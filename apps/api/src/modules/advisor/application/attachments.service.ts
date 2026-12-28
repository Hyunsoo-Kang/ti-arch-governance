import { createHash, randomUUID } from 'node:crypto'
import { Inject, Injectable, Logger } from '@nestjs/common'
import { authorizeAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import {
  addRedactions,
  emptyRedactions,
  redact,
  type Redactions,
  totalRedactions,
} from '../domain/redaction.js'
import { ATTACHMENT_LIMITS, type MediaType, type SendMode } from '../domain/attachment.js'
import { detect, MIME } from '../infrastructure/extractors/detect.js'
import { readDocx, readPptx } from '../infrastructure/extractors/office.js'
import { EncryptedFileError, readPdf } from '../infrastructure/extractors/pdf.js'
import { OBJECT_STORAGE, type AgentPart, type ObjectStorage } from './ports.js'
import { optional } from '../../../shared/errors/missing.js'

export interface AttachmentUse {
  id: string
  sendMode: SendMode
  confirmedUnmasked: boolean
}

const reject = (reason: string, message: string) =>
  new DomainError('attachment-rejected', message, { data: { reason } })

const view = (row: {
  id: string
  fileName: string
  mediaType: MediaType
  sizeBytes: number
  pageCount: number | null
  hasImages: boolean
  textRedactions: unknown
  pdfTextPersonal: boolean
  status: string
  rejectReason: string | null
}) => ({
  id: row.id,
  fileName: row.fileName,
  mediaType: row.mediaType,
  sizeBytes: row.sizeBytes,
  pageCount: row.pageCount,
  hasImages: row.hasImages,
  textRedactions: { ...emptyRedactions(), ...(row.textRedactions as Partial<Redactions>) },
  pdfTextHasPersonalData: row.pdfTextPersonal,
  status: row.status,
  rejectReason: row.rejectReason,
})

/** 모델에 보낼 파일 하나(첨부·054 프로젝트 문서 공통) */
export interface PartSource {
  id: string
  fileName: string
  mediaType: string
  sendMode: SendMode
  pageCount: number | null
}

/**
 * 파일 → 모델 입력 파트(research R7): `[파일 id "이름" p.N]` 머리표 + 원본 또는 가린 글.
 * 원본 PDF는 파일째, 그 밖에는 쪽마다 글을 가려 보낸다(원본이면 쪽 그림도).
 */
export async function filePartsOf(row: PartSource, bytes: Uint8Array): Promise<AgentPart[]> {
  const parts: AgentPart[] = []
  const head = (page: number | null) => `[파일 ${row.id} "${row.fileName}"${page ? ` p.${page}` : ''}]`
  if (row.mediaType === 'png' || row.mediaType === 'jpeg') {
    parts.push(
      { type: 'text', text: head(1) },
      { type: 'file', mediaType: MIME[row.mediaType], data: bytes, filename: row.fileName },
    )
    return parts
  }
  if (row.mediaType === 'pdf' && row.sendMode === 'original') {
    parts.push(
      { type: 'text', text: `${head(null)} PDF ${row.pageCount ?? ''}쪽. 쪽 번호는 PDF 쪽 순서다` },
      { type: 'file', mediaType: MIME.pdf, data: bytes, filename: row.fileName },
    )
    return parts
  }
  const pages =
    row.mediaType === 'pdf'
      ? (await readPdf(bytes)).pages.map((text, i) => ({ no: i + 1, text, images: [] }))
      : row.mediaType === 'pptx'
        ? readPptx(bytes)
        : readDocx(bytes)
  for (const page of pages) {
    parts.push({
      type: 'text',
      text: `<attachment>\n${head(page.no)}\n${redact(page.text).text}\n</attachment>`,
    })
    if (row.sendMode === 'original')
      for (const image of page.images)
        parts.push({
          type: 'file',
          mediaType: image.mediaType,
          data: image.data,
          filename: `${row.fileName} p.${page.no} ${image.name}`,
        })
  }
  return parts
}

/** 첨부(FR-001a·FR-001b, research R4·R7). 원본은 업로더와 감사자만 연다 */
@Injectable()
export class AttachmentsService {
  private readonly logger = new Logger('attachments')

  constructor(
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
    @Inject(Database) private readonly db: Database,
  ) {}

  async issue(actor: Subject, input: { fileName: string; mediaType: MediaType; sizeBytes: number }) {
    if (!this.storage.available) throw new DomainError('storage-unavailable', '첨부 저장소가 설정되지 않음')
    if (input.sizeBytes > ATTACHMENT_LIMITS.maxBytes) throw reject('size', '파일은 20MB까지입니다')
    await this.cleanup(actor.userId)
    const storageKey = `advisor/${actor.userId}/${randomUUID()}`
    const row = await this.db.client.aiAttachment.create({
      data: {
        uploaderId: actor.userId,
        storageKey,
        fileName: input.fileName.slice(0, 200),
        mediaType: input.mediaType,
        sizeBytes: input.sizeBytes,
      },
    })
    const { url, expiresAt } = await this.storage.uploadUrl(
      storageKey,
      MIME[input.mediaType],
      input.sizeBytes,
    )
    return { id: row.id, uploadUrl: url, expiresAt: expiresAt.toISOString() }
  }

  /** 올린 뒤 확인: 형식·크기·쪽 수·암호 검사, 추출 글의 가림 개수(Edge Case) */
  async confirm(actor: Subject, id: string) {
    const row = await this.own(actor, id)
    if (row.requestId) throw new DomainError('conflict', '이미 요청에 쓴 첨부')
    const bytes = await this.storage.read(row.storageKey)
    const fail = async (reason: string, message: string) => {
      await this.db.client.aiAttachment.update({
        where: { id },
        data: { status: 'rejected', rejectReason: reason },
      })
      return reject(reason, message)
    }
    if (!bytes) throw await fail('missing', '올린 파일을 찾을 수 없습니다')
    if (bytes.length > ATTACHMENT_LIMITS.maxBytes) throw await fail('size', '파일은 20MB까지입니다')
    const actual = detect(bytes)
    if (actual === 'encrypted')
      throw await fail('encrypted', '암호가 걸렸거나 옛 형식(.ppt·.doc)인 파일은 올릴 수 없습니다')
    if (!actual || actual !== row.mediaType)
      throw await fail('type', '파일 형식이 확장자와 다르거나 지원하지 않습니다')
    let extracted: { pages: number | null; hasImages: boolean; text: string[] }
    try {
      extracted = await this.extract(actual, bytes)
    } catch (error) {
      const encrypted = error instanceof EncryptedFileError
      throw await fail(
        encrypted ? 'encrypted' : 'corrupt',
        encrypted ? '암호가 걸린 파일은 올릴 수 없습니다' : '파일을 읽을 수 없습니다',
      )
    }
    if (extracted.pages !== null && extracted.pages > ATTACHMENT_LIMITS.maxPages)
      throw await fail('pages', '100쪽(슬라이드)까지 올릴 수 있습니다')
    const redactions = extracted.text
      .map((t) => redact(t).redactions)
      .reduce(addRedactions, emptyRedactions())
    const saved = await this.db.client.aiAttachment.update({
      where: { id },
      data: {
        sizeBytes: bytes.length,
        pageCount: extracted.pages,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        hasImages: extracted.hasImages,
        textRedactions: redactions,
        pdfTextPersonal: actual === 'pdf' && totalRedactions(redactions) > 0,
        status: 'ready',
        rejectReason: null,
      },
    })
    return view(saved)
  }

  async downloadUrl(actor: Subject, id: string): Promise<string> {
    const row = await this.db.client.aiAttachment.findUnique({ where: { id } })
    if (!row || (row.uploaderId !== actor.userId && !authorizeAdmin(actor, 'audit.read')))
      throw new DomainError('not-found', '첨부 없음')
    return this.storage.downloadUrl(row.storageKey, row.fileName)
  }

  /** 요청 만들 때 첨부 확인(FR-001b): 내 것, 준비됨, 아직 안 씀, 그림·개인정보 원본 전송은 확인 필요 */
  async checkUses(actor: Subject, uses: readonly AttachmentUse[]) {
    if (uses.length > ATTACHMENT_LIMITS.perRequest) throw invalidField('attachments', '첨부는 5개까지입니다')
    const rows = await this.db.client.aiAttachment.findMany({ where: { id: { in: uses.map((u) => u.id) } } })
    return uses.map((use) => {
      const row = rows.find((r) => r.id === use.id)
      if (!row || row.uploaderId !== actor.userId || row.status !== 'ready' || row.requestId)
        throw new DomainError('validation', '쓸 수 없는 첨부', {
          errors: [{ field: 'attachments', message: '확인되지 않았거나 이미 쓴 첨부입니다' }],
        })
      const image = row.mediaType === 'png' || row.mediaType === 'jpeg'
      const sendMode = image ? 'original' : use.sendMode
      const needsConsent = sendMode === 'original' && (row.hasImages || row.pdfTextPersonal)
      if (needsConsent && !use.confirmedUnmasked)
        throw new DomainError('validation', '그림·개인정보 원본 전송 확인이 필요합니다', {
          errors: [
            {
              field: 'attachments',
              message: '그림이나 가릴 수 없는 개인정보가 있어 원본 전송 확인이 필요합니다',
            },
          ],
        })
      return {
        id: row.id,
        sha256: row.sha256 ?? '',
        sendMode,
        confirmedUnmasked: use.confirmedUnmasked,
        fileName: row.fileName,
        sizeBytes: row.sizeBytes,
      }
    })
  }

  async link(
    requestId: string,
    uses: readonly { id: string; sendMode: SendMode; confirmedUnmasked: boolean }[],
  ) {
    for (const use of uses)
      await this.db.client.aiAttachment.update({
        where: { id: use.id },
        data: { requestId, sendMode: use.sendMode, confirmedUnmasked: use.confirmedUnmasked },
      })
  }

  forRequest(requestId: string) {
    return this.db.client.aiAttachment.findMany({ where: { requestId }, orderBy: { createdAt: 'asc' } })
  }

  async views(requestId: string) {
    return (await this.forRequest(requestId)).map(view)
  }

  /** 모델 입력 파트(research R7): `[파일 id "이름" p.N]` 머리표 + 원본 또는 가린 글 */
  async parts(
    requestId: string,
  ): Promise<{ parts: AgentPart[]; pages: { id: string; pageCount: number | null }[] }> {
    const rows = await this.forRequest(requestId)
    const parts: AgentPart[] = []
    for (const row of rows) {
      const bytes = await this.storage.read(row.storageKey)
      if (bytes) parts.push(...(await filePartsOf(row, bytes)))
    }
    return {
      parts,
      pages: rows.map((r) => ({
        id: r.id,
        pageCount:
          r.pageCount ??
          (r.mediaType === 'docx' || r.mediaType === 'png' || r.mediaType === 'jpeg' ? 1 : null),
      })),
    }
  }

  private async own(actor: Subject, id: string) {
    const row = await this.db.client.aiAttachment.findUnique({ where: { id } })
    if (!row || row.uploaderId !== actor.userId) throw new DomainError('not-found', '첨부 없음')
    return row
  }

  private async extract(
    type: MediaType,
    bytes: Uint8Array,
  ): Promise<{ pages: number | null; hasImages: boolean; text: string[] }> {
    if (type === 'png' || type === 'jpeg') return { pages: 1, hasImages: true, text: [] }
    if (type === 'pdf') {
      const { pages } = await readPdf(bytes)
      return { pages: pages.length, hasImages: true, text: pages }
    }
    const pages = type === 'pptx' ? readPptx(bytes) : readDocx(bytes)
    return {
      pages: type === 'pptx' ? pages.length : null,
      hasImages: pages.some((p) => p.images.length > 0),
      text: pages.map((p) => p.text),
    }
  }

  /** 요청에 연결되지 않은 24시간 지난 업로드 정리(data-model AiAttachment.request_id) */
  private async cleanup(uploaderId: string): Promise<void> {
    const stale = await this.db.client.aiAttachment.findMany({
      where: {
        uploaderId,
        requestId: null,
        createdAt: { lt: new Date(Date.now() - ATTACHMENT_LIMITS.staleHours * 3_600_000) },
      },
      select: { id: true, storageKey: true },
    })
    // 저장소에서 지운 것만 행을 지운다 — 지우지 못한 파일은 행이 남아 다음 정리 때 다시 시도된다(고아 파일 방지)
    const removed: string[] = []
    for (const row of stale)
      if (
        await optional(
          this.storage.remove(row.storageKey).then(() => true),
          this.logger,
          `첨부 ${row.id} 삭제`,
        )
      )
        removed.push(row.id)
    if (removed.length > 0) await this.db.client.aiAttachment.deleteMany({ where: { id: { in: removed } } })
  }
}
