import { Inject, Injectable } from '@nestjs/common'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { SendMode } from '../domain/attachment.js'
import { PROPOSAL_LIMITS } from '../domain/proposal.js'
import { readPdf } from '../infrastructure/extractors/pdf.js'
import { ProposalStore } from '../infrastructure/proposal.store.js'
import { filePartsOf } from './attachments.service.js'
import { type AgentPart, OBJECT_STORAGE, type ObjectStorage } from './ports.js'

export interface DocumentUse {
  id: string
  sendMode: SendMode
  confirmedUnmasked: boolean
}

export interface CheckedDocument {
  documentId: string
  sendMode: SendMode
  confirmedUnmasked: boolean
  title: string
  revision: number
  sha256: string
}

/** 모델이 읽을 수 있는 형식(추출기가 있는 것) */
const READABLE = new Set(['pdf', 'docx', 'pptx'])
/** 제안 입력으로 쓰는 문서 종류 */
const KINDS = new Set(['rfp', 'minutes', 'other'])

/**
 * 054 제안 초안 입력: 프로젝트 문서(052)를 다시 올리지 않고 같은 비공개 저장소(ADR-0024)에서 읽는다.
 * 추출·가림은 AI 첨부와 같다. 원본 전송은 그림·개인정보를 미리 알 수 없으니 늘 확인을 받는다.
 */
@Injectable()
export class ProposalDocuments {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    @Inject(ProposalStore) private readonly store: ProposalStore,
  ) {}

  async check(projectId: string, uses: readonly DocumentUse[]): Promise<CheckedDocument[]> {
    if (uses.length === 0) throw invalidField('projectDocuments', 'RFP 문서를 하나 이상 골라 주세요')
    if (uses.length > PROPOSAL_LIMITS.documents)
      throw invalidField('projectDocuments', `문서는 ${PROPOSAL_LIMITS.documents}개까지입니다`)
    if (new Set(uses.map((u) => u.id)).size !== uses.length)
      throw invalidField('projectDocuments', '같은 문서를 두 번 골랐습니다')
    const rows = await this.db.client.projectDocument.findMany({
      where: { id: { in: uses.map((u) => u.id) } },
    })
    return uses.map((use) => {
      const row = rows.find((r) => r.id === use.id)
      if (!row || row.projectId !== projectId || row.status !== 'ready' || row.archivedAt)
        throw invalidField('projectDocuments', '이 프로젝트에서 쓸 수 있는 문서가 아닙니다')
      if (!KINDS.has(row.kind))
        throw invalidField('projectDocuments', 'RFP·회의록·기타 문서만 제안 입력으로 씁니다')
      if (!READABLE.has(row.mediaType))
        throw invalidField('projectDocuments', 'PDF·Word·PowerPoint 문서만 읽을 수 있습니다')
      if (use.sendMode === 'original' && !use.confirmedUnmasked)
        throw new DomainError('validation', '원본 전송 확인이 필요합니다', {
          errors: [
            {
              field: 'projectDocuments',
              message: '원본은 그림·개인정보를 가리지 않고 보냅니다. 확인해 주세요',
            },
          ],
        })
      return {
        documentId: row.id,
        sendMode: use.sendMode,
        confirmedUnmasked: use.confirmedUnmasked,
        title: row.title,
        revision: row.revision,
        sha256: row.sha256 ?? '',
      }
    })
  }

  /**
   * 055 회의록에서 찾기: 요청에 붙이지 않고 그 프로젝트 문서 하나를 읽는다(검사는 check와 같다)
   */
  async readOne(
    projectId: string,
    use: DocumentUse,
  ): Promise<{ document: CheckedDocument; parts: AgentPart[]; pageCount: number | null }> {
    const [document] = await this.check(projectId, [use])
    if (!document) throw invalidField('document', '문서를 골라 주세요')
    const row = await this.db.client.projectDocument.findUniqueOrThrow({
      where: { id: document.documentId },
      select: { storageKey: true, mediaType: true, fileName: true },
    })
    const bytes = await this.storage.read(row.storageKey)
    if (!bytes) throw new DomainError('not-found', '문서 파일을 찾을 수 없음')
    const pageCount = row.mediaType === 'pdf' ? (await readPdf(bytes)).pages.length : null
    const parts = await filePartsOf(
      {
        id: document.documentId,
        fileName: document.title || row.fileName,
        mediaType: row.mediaType,
        sendMode: use.sendMode,
        pageCount,
      },
      bytes,
    )
    return { document, parts, pageCount }
  }

  /** 모델 입력 파트와 문서별 쪽 수(⟦RFP p.N⟧ 검증) */
  async parts(requestId: string): Promise<{ parts: AgentPart[]; pageCount: number }> {
    const parts: AgentPart[] = []
    let pageCount = 0
    for (const doc of await this.store.documents(requestId)) {
      const bytes = await this.storage.read(doc.storageKey)
      if (!bytes) continue
      const pages = doc.mediaType === 'pdf' ? (await readPdf(bytes)).pages.length : null
      parts.push(
        ...(await filePartsOf(
          {
            id: doc.documentId,
            fileName: doc.title || doc.fileName,
            mediaType: doc.mediaType,
            sendMode: doc.sendMode,
            pageCount: pages,
          },
          bytes,
        )),
      )
      // 문서가 여럿이면 쪽 번호는 문서마다 따로라 가장 긴 문서를 상한으로 본다
      pageCount = Math.max(pageCount, pages ?? 1_000)
    }
    return { parts, pageCount }
  }
}
