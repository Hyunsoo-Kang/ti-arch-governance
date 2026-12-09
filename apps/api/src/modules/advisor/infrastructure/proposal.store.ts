import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { readList } from '../../../shared/json/stored.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { SendMode } from '../domain/attachment.js'
import type {
  MatrixStatus,
  SectionCitation,
  StoredFinding,
  StoredMatrixRow,
  StoredOutline,
} from '../domain/proposal.js'
import { STALL_MS } from '../domain/request.js'

const json = (value: unknown) => value as Prisma.InputJsonValue

/** 확인률 재료: AI가 낸 인용 수와 그중 확인된 수 */
export interface CitationCounts {
  total: number
  verified: number
}

export interface SectionMatrixRow {
  requirementId: string
  status: MatrixStatus
  note: string
}

export interface SectionRecord {
  id: string
  key: string
  position: number
  revision: number
  title: string
  body: string
  requirementIds: string[]
  technologies: { name: string; version?: string | undefined }[]
  matrix: SectionMatrixRow[]
  citations: SectionCitation[]
  status: 'writing' | 'ready' | 'failed'
  failure: string | null
  instruction: string | null
  createdBy: string
  createdAt: Date
}

export interface ProposalRecord {
  requestId: string
  strategyNote: string
  outline: StoredOutline | null
  matrix: StoredMatrixRow[]
  findings: StoredFinding[]
  checkedAt: Date | null
}

export interface RequestDocumentRecord {
  documentId: string
  position: number
  sendMode: SendMode
  confirmedUnmasked: boolean
  title: string
  kind: string
  fileName: string
  mediaType: string
  revision: number
  sha256: string | null
  storageKey: string
}

type SectionRow = Prisma.AiProposalSectionGetPayload<object>

function toSection(row: SectionRow, now: Date): SectionRecord {
  // 쓰다 멈춘 장(실행기가 죽었다)은 실패로 본다
  const stalled = row.status === 'writing' && now.getTime() - row.createdAt.getTime() > STALL_MS
  return {
    id: row.id,
    key: row.key,
    position: row.position,
    revision: row.revision,
    title: row.title,
    body: row.body,
    requirementIds: row.requirementIds,
    technologies: row.technologies as unknown as SectionRecord['technologies'],
    matrix: row.matrix as unknown as SectionMatrixRow[],
    citations: row.citations as unknown as SectionCitation[],
    status: stalled ? 'failed' : row.status,
    failure: stalled ? '시간 안에 끝나지 않았다' : row.failure,
    instruction: row.instruction,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
  }
}

/** 054 제안 초안: 입력 문서·골격·장 판·추적표·지적 */
@Injectable()
export class ProposalStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async create(
    requestId: string,
    strategyNote: string,
    documents: readonly { documentId: string; sendMode: SendMode; confirmedUnmasked: boolean }[],
  ): Promise<void> {
    await this.db.client.aiProposal.create({ data: { requestId, strategyNote } })
    if (documents.length > 0)
      await this.db.client.aiRequestDocument.createMany({
        data: documents.map((d, position) => ({
          requestId,
          position,
          documentId: d.documentId,
          sendMode: d.sendMode,
          confirmedUnmasked: d.confirmedUnmasked,
        })),
      })
  }

  async documents(requestId: string): Promise<RequestDocumentRecord[]> {
    const rows = await this.db.client.aiRequestDocument.findMany({
      where: { requestId },
      orderBy: { position: 'asc' },
      include: {
        document: {
          select: {
            title: true,
            kind: true,
            fileName: true,
            mediaType: true,
            revision: true,
            sha256: true,
            storageKey: true,
          },
        },
      },
    })
    return rows.map(({ document, requestId: _r, ...r }) => ({ ...r, ...document }))
  }

  async get(requestId: string): Promise<ProposalRecord | null> {
    const row = await this.db.client.aiProposal.findUnique({ where: { requestId } })
    if (!row) return null
    const outline = row.outline as unknown as Partial<StoredOutline>
    return {
      requestId: row.requestId,
      strategyNote: row.strategyNote,
      outline: outline.schema ? (outline as StoredOutline) : null,
      matrix: row.matrix as unknown as StoredMatrixRow[],
      findings: row.findings as unknown as StoredFinding[],
      checkedAt: row.checkedAt,
    }
  }

  async saveOutline(requestId: string, outline: StoredOutline): Promise<void> {
    await this.db.client.aiProposal.update({ where: { requestId }, data: { outline: json(outline) } })
  }

  async saveCheck(requestId: string, matrix: StoredMatrixRow[], findings: StoredFinding[]): Promise<void> {
    await this.db.client.aiProposal.update({
      where: { requestId },
      data: { matrix: json(matrix), findings: json(findings), checkedAt: new Date() },
    })
  }

  /** 새 판을 쓰는 중으로 연다. 같은 장을 동시에 다시 쓰면 판 번호 유일 제약에 걸린다 */
  async openSection(input: {
    requestId: string
    key: string
    position: number
    title: string
    createdBy: string
    instruction?: string | null
  }): Promise<{ id: string; revision: number }> {
    const last = await this.db.client.aiProposalSection.findFirst({
      where: { requestId: input.requestId, key: input.key },
      orderBy: { revision: 'desc' },
      select: { revision: true },
    })
    const revision = (last?.revision ?? 0) + 1
    const row = await this.db.client.aiProposalSection.create({
      data: {
        requestId: input.requestId,
        key: input.key,
        position: input.position,
        revision,
        title: input.title,
        createdBy: input.createdBy,
        instruction: input.instruction ?? null,
      },
      select: { id: true },
    })
    // 진행 표시: 장을 열 때도 요청이 살아 있다
    await this.db.client.aiRequest.update({
      where: { id: input.requestId },
      data: { lastProgressAt: new Date() },
    })
    return { id: row.id, revision }
  }

  async finishSection(
    id: string,
    result: {
      title: string
      body: string
      requirementIds: string[]
      technologies: SectionRecord['technologies']
      matrix: SectionMatrixRow[]
      citations: SectionCitation[]
    },
  ): Promise<void> {
    await this.db.client.aiProposalSection.update({
      where: { id },
      data: {
        status: 'ready',
        title: result.title,
        body: result.body,
        requirementIds: result.requirementIds,
        technologies: json(result.technologies),
        matrix: json(result.matrix),
        citations: json(result.citations),
      },
    })
  }

  async failSection(id: string, failure: string): Promise<void> {
    await this.db.client.aiProposalSection.update({
      where: { id },
      data: { status: 'failed', failure: failure.slice(0, 300) },
    })
  }

  /** 장마다 마지막 판(쓰는 중 포함) */
  async latestSections(requestId: string, now = new Date()): Promise<SectionRecord[]> {
    const rows = await this.db.client.aiProposalSection.findMany({
      where: { requestId },
      orderBy: [{ position: 'asc' }, { revision: 'desc' }],
    })
    const seen = new Set<string>()
    return rows.filter((r) => !seen.has(r.key) && seen.add(r.key)).map((r) => toSection(r, now))
  }

  /** 장마다 마지막 "쓸 수 있는" 판: 다시 쓰다 실패하면 그 앞 판을 쓴다 */
  async readySections(requestId: string): Promise<SectionRecord[]> {
    const rows = await this.db.client.aiProposalSection.findMany({
      where: { requestId, status: 'ready' },
      orderBy: [{ position: 'asc' }, { revision: 'desc' }],
    })
    const seen = new Set<string>()
    const now = new Date()
    return rows.filter((r) => !seen.has(r.key) && seen.add(r.key)).map((r) => toSection(r, now))
  }

  /**
   * 요청별 인용 수(확인률, 권고와 같은 공식). 장마다 마지막 ready 판의 인용만 센다.
   * 저장된 인용에는 지운 것(removed)도 남아 있다
   */
  async citationCounts(requestIds: readonly string[]): Promise<Map<string, CitationCounts>> {
    const out = new Map<string, CitationCounts>()
    if (requestIds.length === 0) return out
    const rows = await this.db.client.aiProposalSection.findMany({
      where: { requestId: { in: [...requestIds] }, status: 'ready' },
      orderBy: [{ requestId: 'asc' }, { key: 'asc' }, { revision: 'desc' }],
      select: { requestId: true, key: true, citations: true },
    })
    const seen = new Set<string>()
    for (const row of rows) {
      const id = `${row.requestId} ${row.key}`
      if (seen.has(id)) continue
      seen.add(id)
      const verdicts = readList<{ verdict?: unknown }>(row.citations, '장 인용').map((c) => c.verdict)
      const counts = out.get(row.requestId) ?? { total: 0, verified: 0 }
      counts.total += verdicts.length
      counts.verified += verdicts.filter((v) => v !== 'removed').length
      out.set(row.requestId, counts)
    }
    return out
  }

  /** 055 확정판의 장(판 id). 장 순서로 */
  async sectionsByIds(requestId: string, ids: readonly string[]): Promise<SectionRecord[]> {
    if (ids.length === 0) return []
    const rows = await this.db.client.aiProposalSection.findMany({
      where: { requestId, id: { in: [...ids] } },
      orderBy: { position: 'asc' },
    })
    const now = new Date()
    return rows.map((r) => toSection(r, now))
  }

  async revisions(requestId: string, key: string): Promise<SectionRecord[]> {
    const rows = await this.db.client.aiProposalSection.findMany({
      where: { requestId, key },
      orderBy: { revision: 'desc' },
    })
    const now = new Date()
    return rows.map((r) => toSection(r, now))
  }
}
