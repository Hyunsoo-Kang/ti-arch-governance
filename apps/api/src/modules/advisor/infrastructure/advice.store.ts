import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { StoredAdvice } from '../domain/advice.js'
import type { Provider } from '../domain/provider.js'
import { readList } from '../../../shared/json/stored.js'
import type { DraftFindingRecord, LastCheckRecord, StoredFindingCitation } from '../domain/request-record.js'

export type StoredFallbackReason = 'disabled' | 'empty' | 'invalid' | 'timeout' | 'provider_error'

export interface SurfaceRecord {
  requestId: string
  catalogId: string
  catalogVersion: string
  components: unknown[]
  fallbackReason: StoredFallbackReason | null
  dropped: Record<string, number>
  layoutMs: number
  provider: Provider | null
  model: string | null
  promptVersion: string
}

export type FindingResolution = 'dismissed' | 'open' | 'applied'

/** 요청 결과물: 권고 본문·화면 배치·초안 점검 지적 */
@Injectable()
export class AdviceStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async saveAdvice(
    requestId: string,
    advice: StoredAdvice,
    stats: { total: number; verified: number; removed: number },
  ): Promise<void> {
    const row = {
      body: advice as unknown as Prisma.InputJsonValue,
      citationTotal: stats.total,
      citationVerified: stats.verified,
      citationRemoved: stats.removed,
    }
    await this.db.client.aiAdvice.upsert({ where: { requestId }, update: row, create: { requestId, ...row } })
  }

  /** 권고 1:1, 다시 만들면 덮어쓴다(009) */
  async saveSurface(data: SurfaceRecord): Promise<void> {
    const { requestId, components, fallbackReason, ...rest } = data
    const row = {
      ...rest,
      components: components as Prisma.InputJsonValue,
      fallback: fallbackReason !== null,
      fallbackReason,
      componentCount: components.length,
    }
    await this.db.client.aiAdviceSurface.upsert({
      where: { requestId },
      update: row,
      create: { requestId, ...row },
    })
  }

  surface(requestId: string) {
    return this.db.client.aiAdviceSurface.findUnique({ where: { requestId } })
  }

  async findings(requestId: string): Promise<DraftFindingRecord[]> {
    const rows = await this.db.client.aiDraftFinding.findMany({
      where: { requestId },
      orderBy: { seq: 'asc' },
      select: {
        seq: true,
        category: true,
        source: true,
        location: true,
        message: true,
        citations: true,
        suggestedGround: true,
        resolution: true,
      },
    })
    return rows.map((r) => ({ ...r, citations: readList<StoredFindingCitation>(r.citations, '지적 인용') }))
  }

  async resolveFinding(
    requestId: string,
    seq: number,
    resolution: FindingResolution,
    actorId: string,
  ): Promise<boolean> {
    const reopened = resolution === 'open'
    const result = await this.db.client.aiDraftFinding.updateMany({
      where: { requestId, seq },
      data: {
        resolution,
        resolvedBy: reopened ? null : actorId,
        resolvedAt: reopened ? null : new Date(),
      },
    })
    return result.count === 1
  }

  /** 초안 버전의 마지막 완료 점검(FR-015) */
  async lastCheck(versionId: string): Promise<LastCheckRecord | null> {
    const row = await this.db.client.aiRequest.findFirst({
      where: { targetVersionId: versionId, kind: 'draft_check', status: 'completed' },
      orderBy: { finishedAt: 'desc' },
      select: {
        id: true,
        finishedAt: true,
        findings: { where: { resolution: 'open' }, select: { seq: true } },
      },
    })
    return row ? { requestId: row.id, finishedAt: row.finishedAt, openFindings: row.findings.length } : null
  }
}
