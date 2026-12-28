import { createHash } from 'node:crypto'
import { Inject, Injectable, Logger } from '@nestjs/common'
import {
  authorizeAdmin,
  canManageProject,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { optional } from '../../../shared/errors/missing.js'
import { uuid7 } from '../../../shared/ids/uuid7.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isUniqueViolation } from '../../../shared/prisma/errors.js'
import type { ObjectStorage } from '../../../shared/storage/object-storage.js'
import { AuditRecorder } from '../../audit/index.js'
import { ProjectService } from '../../taxonomy/index.js'
import {
  checkDocumentFileName,
  checkDocumentNote,
  checkDocumentTitle,
  detectDocument,
  DOCUMENT_LIMITS,
  DOCUMENT_MIME,
  documentRejected,
  type DocumentKind,
  type DocumentMediaType,
} from '../domain/document.js'

export const PROJECT_DOCUMENT_STORAGE = Symbol('PROJECT_DOCUMENT_STORAGE')

export interface DocumentRevisionView {
  id: string
  revision: number
  fileName: string
  mediaType: DocumentMediaType
  sizeBytes: number
  note: string | null
  uploadedBy: { id: string; name: string } | null
  uploadedAt: string
}

export interface DocumentSeriesView {
  seriesId: string
  kind: DocumentKind
  title: string
  latest: DocumentRevisionView
  /** 지난 판(최신 판 빼고, 새것부터) */
  previous: DocumentRevisionView[]
}

export interface DocumentListView {
  canManage: boolean
  series: DocumentSeriesView[]
}

export interface DocumentIssueInput {
  kind: DocumentKind
  title: string
  note?: string | null
  fileName: string
  mediaType: DocumentMediaType
  sizeBytes: number
  /** 주면 그 문서의 새 판 */
  seriesId?: string
}

interface DocumentRow {
  id: string
  projectId: string
  seriesId: string
  revision: number
  kind: DocumentKind
  title: string
  note: string | null
  fileName: string
  mediaType: DocumentMediaType
  sizeBytes: number
  sha256: string | null
  storageKey: string
  status: 'uploaded' | 'ready' | 'rejected'
  uploadedBy: string
  createdAt: Date
  confirmedAt: Date | null
  archivedAt: Date | null
}

/** 052 프로젝트 문서: 올리기(서명 URL) → 확인 → 목록·내려받기·보관. 기밀 문서라 내려받기도 감사에 남긴다 */
@Injectable()
export class ProjectDocuments {
  private readonly logger = new Logger('project-documents')

  constructor(
    @Inject(PROJECT_DOCUMENT_STORAGE) private readonly storage: ObjectStorage,
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(ProjectService) private readonly projects: ProjectService,
  ) {}

  async list(actor: Subject, projectId: string): Promise<DocumentListView> {
    const project = await this.readable(actor, projectId)
    const rows = (await this.db.client.projectDocument.findMany({
      where: { projectId, status: 'ready', archivedAt: null },
      orderBy: [{ seriesId: 'asc' }, { revision: 'desc' }],
    })) as DocumentRow[]
    const names = await this.names(rows.map((r) => r.uploadedBy))
    const bySeries = new Map<string, DocumentRow[]>()
    for (const row of rows) bySeries.set(row.seriesId, [...(bySeries.get(row.seriesId) ?? []), row])
    const series = [...bySeries.values()]
      .flatMap(([latest, ...previous]) =>
        latest
          ? [
              {
                seriesId: latest.seriesId,
                kind: latest.kind,
                title: latest.title,
                latest: revisionView(latest, names),
                previous: previous.map((r) => revisionView(r, names)),
              },
            ]
          : [],
      )
      .sort((a, b) => b.latest.uploadedAt.localeCompare(a.latest.uploadedAt))
    return { canManage: this.canManage(actor, project), series }
  }

  async issue(actor: Subject, projectId: string, input: DocumentIssueInput) {
    const project = await this.readable(actor, projectId)
    this.requireManage(actor, project)
    if (!this.storage.available) throw new DomainError('storage-unavailable', '문서 저장소가 설정되지 않음')
    if (input.sizeBytes > DOCUMENT_LIMITS.maxBytes) throw documentRejected('size', '파일은 20MB까지입니다')
    const fileName = checkDocumentFileName(input.fileName)
    const note = checkDocumentNote(input.note)
    await this.cleanup(actor.userId)
    const id = uuid7()
    const storageKey = `projects/${projectId}/${id}`
    let row: DocumentRow
    try {
      row = await this.db.transaction(async () => {
        const base = input.seriesId ? await this.series(projectId, input.seriesId) : null
        return this.db.client.projectDocument.create({
          data: {
            id,
            projectId,
            seriesId: base?.seriesId ?? id,
            revision: (base?.maxRevision ?? 0) + 1,
            kind: base?.kind ?? input.kind,
            title: base?.title ?? checkDocumentTitle(input.title),
            note,
            fileName,
            mediaType: input.mediaType,
            sizeBytes: input.sizeBytes,
            storageKey,
            uploadedBy: actor.userId,
          },
        })
      })
    } catch (error) {
      if (isUniqueViolation(error))
        throw new DomainError('conflict', '같은 문서의 새 판을 누가 먼저 올리고 있습니다')
      throw error
    }
    const { url, expiresAt } = await this.storage.uploadUrl(
      storageKey,
      DOCUMENT_MIME[input.mediaType],
      input.sizeBytes,
    )
    return { id: row.id, uploadUrl: url, expiresAt: expiresAt.toISOString() }
  }

  /** 올린 뒤 확인: 형식·크기·해시. 실패하면 자리와 파일을 지운다(판 번호가 비지 않게) */
  async confirm(actor: Subject, projectId: string, id: string): Promise<DocumentRevisionView> {
    await this.readable(actor, projectId)
    const row = await this.own(actor, projectId, id)
    const bytes = await this.storage.read(row.storageKey, DOCUMENT_LIMITS.maxBytes + 1)
    const fail = async (reason: string, message: string) => {
      await this.discard(row)
      return documentRejected(reason, message)
    }
    if (!bytes) throw await fail('missing', '올린 파일을 찾을 수 없습니다')
    if (bytes.length > DOCUMENT_LIMITS.maxBytes) throw await fail('size', '파일은 20MB까지입니다')
    const actual = detectDocument(bytes)
    if (actual === 'encrypted')
      throw await fail('encrypted', '암호가 걸렸거나 옛 형식(.doc·.ppt·.xls)인 파일은 올릴 수 없습니다')
    if (!actual || actual !== row.mediaType)
      throw await fail('type', '파일 형식이 확장자와 다르거나 지원하지 않습니다')
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    return this.db.transaction(async () => {
      const saved = (await this.db.client.projectDocument.update({
        where: { id },
        data: { status: 'ready', sizeBytes: bytes.length, sha256, confirmedAt: new Date() },
      })) as DocumentRow
      await this.audit.record({
        action: 'project_document.uploaded',
        targetType: 'project',
        targetId: projectId,
        after: auditShape(saved),
      })
      return revisionView(saved, await this.names([saved.uploadedBy]))
    })
  }

  /** 내려받기 서명 URL. 보관한 판은 감사자·관리자만 */
  async downloadUrl(actor: Subject, projectId: string, id: string): Promise<string> {
    await this.readable(actor, projectId)
    const row = (await this.db.client.projectDocument.findUnique({ where: { id } })) as DocumentRow | null
    if (!row || row.projectId !== projectId || row.status !== 'ready')
      throw new DomainError('not-found', '문서 없음')
    if (row.archivedAt && !authorizeAdmin(actor, 'audit.read'))
      throw new DomainError('not-found', '문서 없음')
    await this.audit.record({
      action: 'project_document.downloaded',
      targetType: 'project',
      targetId: projectId,
      after: auditShape(row),
    })
    return this.storage.downloadUrl(row.storageKey, row.fileName)
  }

  /** 그 판 보관: 목록에서 빠지고 파일·기록은 남는다 */
  async archive(actor: Subject, projectId: string, id: string): Promise<void> {
    const project = await this.readable(actor, projectId)
    this.requireManage(actor, project)
    const row = (await this.db.client.projectDocument.findUnique({ where: { id } })) as DocumentRow | null
    if (!row || row.projectId !== projectId || row.status !== 'ready')
      throw new DomainError('not-found', '문서 없음')
    if (row.archivedAt) return
    await this.db.transaction(async () => {
      await this.db.client.projectDocument.update({
        where: { id },
        data: { archivedAt: new Date(), archivedBy: actor.userId },
      })
      await this.audit.record({
        action: 'project_document.archived',
        targetType: 'project',
        targetId: projectId,
        before: auditShape(row),
      })
    })
  }

  private async readable(actor: Subject, projectId: string) {
    const view = await this.projects.get(actor, projectId)
    return {
      divisionCode: view.division as DivisionCode,
      leadArchitectId: view.leadArchitect?.id ?? null,
      pmId: view.pm?.id ?? null,
    }
  }

  private canManage(
    actor: Subject,
    project: { divisionCode: DivisionCode; leadArchitectId: string | null; pmId: string | null },
  ): boolean {
    return (
      canManageProject(actor, project.divisionCode) ||
      (actor.active && (project.leadArchitectId === actor.userId || project.pmId === actor.userId))
    )
  }

  private requireManage(
    actor: Subject,
    project: { divisionCode: DivisionCode; leadArchitectId: string | null; pmId: string | null },
  ): void {
    if (!this.canManage(actor, project))
      throw new DomainError('forbidden', '이 프로젝트의 문서를 관리할 권한 없음')
  }

  /** 새 판을 올릴 문서: 같은 프로젝트, 확인된 판이 하나라도 있어야 한다 */
  private async series(projectId: string, seriesId: string) {
    const rows = await this.db.client.projectDocument.findMany({
      where: { seriesId, projectId },
      select: { seriesId: true, revision: true, kind: true, title: true, status: true },
      orderBy: { revision: 'desc' },
    })
    const ready = rows.find((r) => r.status === 'ready')
    if (!ready) throw new DomainError('not-found', '문서 없음')
    return {
      seriesId,
      kind: ready.kind,
      title: ready.title,
      maxRevision: rows[0]?.revision ?? 0,
    }
  }

  private async own(actor: Subject, projectId: string, id: string): Promise<DocumentRow> {
    const row = (await this.db.client.projectDocument.findUnique({ where: { id } })) as DocumentRow | null
    if (!row || row.projectId !== projectId || row.uploadedBy !== actor.userId)
      throw new DomainError('not-found', '문서 없음')
    if (row.status !== 'uploaded') throw new DomainError('conflict', '이미 확인한 문서')
    return row
  }

  private async discard(row: { id: string; storageKey: string }): Promise<void> {
    await optional(this.storage.remove(row.storageKey), this.logger, `문서 ${row.id} 파일 삭제`)
    await this.db.client.projectDocument.deleteMany({ where: { id: row.id, status: 'uploaded' } })
  }

  /** 확인하지 않은 채 24시간 지난 업로드 정리. 저장소에서 지운 것만 행을 지운다(고아 파일 방지) */
  private async cleanup(uploaderId: string): Promise<void> {
    const stale = await this.db.client.projectDocument.findMany({
      where: {
        uploadedBy: uploaderId,
        status: 'uploaded',
        createdAt: { lt: new Date(Date.now() - DOCUMENT_LIMITS.staleHours * 3_600_000) },
      },
      select: { id: true, storageKey: true },
    })
    const removed: string[] = []
    for (const row of stale)
      if (
        await optional(
          this.storage.remove(row.storageKey).then(() => true),
          this.logger,
          `문서 ${row.id} 정리`,
        )
      )
        removed.push(row.id)
    if (removed.length > 0)
      await this.db.client.projectDocument.deleteMany({ where: { id: { in: removed }, status: 'uploaded' } })
  }

  private async names(ids: readonly string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)]
    if (unique.length === 0) return new Map()
    const users = await this.db.client.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    })
    return new Map(users.map((u) => [u.id, u.name]))
  }
}

function revisionView(row: DocumentRow, names: Map<string, string>): DocumentRevisionView {
  const name = names.get(row.uploadedBy)
  return {
    id: row.id,
    revision: row.revision,
    fileName: row.fileName,
    mediaType: row.mediaType,
    sizeBytes: row.sizeBytes,
    note: row.note,
    uploadedBy: name ? { id: row.uploadedBy, name } : null,
    uploadedAt: (row.confirmedAt ?? row.createdAt).toISOString(),
  }
}

function auditShape(row: DocumentRow) {
  return {
    documentId: row.id,
    seriesId: row.seriesId,
    revision: row.revision,
    kind: row.kind,
    title: row.title,
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
  }
}
