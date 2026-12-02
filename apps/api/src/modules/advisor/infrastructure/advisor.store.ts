import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { StoredAdvice } from '../domain/advice.js'
import type { Redactions } from '../domain/redaction.js'
import type { RequestFailure, RequestKind, RequestStatus } from '../domain/request.js'
import type { ToolCallRecord } from '../application/tools/tool-kit.js'

export const requestSelect = {
  id: true,
  kind: true,
  requesterId: true,
  status: true,
  failure: true,
  requirementText: true,
  redactions: true,
  divisionId: true,
  projectId: true,
  systemId: true,
  areas: true,
  proposedScope: true,
  targetVersionId: true,
  inputHash: true,
  regenerateOfId: true,
  provider: true,
  model: true,
  promptVersion: true,
  fallbackUsed: true,
  toolCallCount: true,
  limitReached: true,
  groundsAsOf: true,
  excludedByPolicy: true,
  lastProgressAt: true,
  startedAt: true,
  finishedAt: true,
  createdAt: true,
  feedback: true,
  feedbackComment: true,
  division: { select: { code: true, name: true } },
  project: {
    select: { id: true, code: true, name: true, status: true, division: { select: { code: true } } },
  },
  system: { select: { id: true, name: true } },
  targetVersion: { select: { versionNo: true, artifact: { select: { code: true } } } },
  advice: true,
} as const satisfies Prisma.AiRequestSelect

export type RequestRow = Prisma.AiRequestGetPayload<{ select: typeof requestSelect }>

export interface Settings {
  enabled: boolean
  primaryProvider: 'anthropic' | 'google'
  primaryModel: string
  fallbackProvider: 'anthropic' | 'google' | null
  fallbackModel: string | null
  dailyLimit: number
  version: number
}

/** advisor 저장소(data-model §3). 모듈 밖에서는 쓰지 않는다 */
@Injectable()
export class AdvisorStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async settings(): Promise<Settings> {
    const row = await this.db.client.aiSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } })
    return {
      enabled: row.enabled,
      primaryProvider: row.primaryProvider,
      primaryModel: row.primaryModel,
      fallbackProvider: row.fallbackProvider,
      fallbackModel: row.fallbackModel,
      dailyLimit: row.dailyLimit,
      version: row.version,
    }
  }

  countSince(requesterId: string, since: Date): Promise<number> {
    return this.db.client.aiRequest.count({ where: { requesterId, createdAt: { gte: since } } })
  }

  async reusable(requesterId: string, inputHash: string, since: Date): Promise<string | null> {
    const row = await this.db.client.aiRequest.findFirst({
      where: { requesterId, inputHash, status: 'completed', finishedAt: { gte: since } },
      orderBy: { finishedAt: 'desc' },
      select: { id: true },
    })
    return row?.id ?? null
  }

  async create(data: {
    kind: RequestKind
    requesterId: string
    requirementText: string
    redactions: Redactions
    divisionId: string | null
    projectId: string | null
    systemId: string | null
    areas: ('AA' | 'TA' | 'DA')[]
    targetVersionId: string | null
    inputHash: string
    regenerateOfId: string | null
    promptVersion: string
  }): Promise<string> {
    const row = await this.db.client.aiRequest.create({
      data: { ...data, redactions: data.redactions },
      select: { id: true },
    })
    return row.id
  }

  get(id: string): Promise<RequestRow | null> {
    return this.db.client.aiRequest.findUnique({ where: { id }, select: requestSelect })
  }

  /** 상태를 기대 상태에서만 바꾼다(경합 방지). 바뀌었으면 true */
  async move(
    id: string,
    from: readonly RequestStatus[],
    to: RequestStatus,
    extra: Prisma.AiRequestUpdateManyMutationInput = {},
  ): Promise<boolean> {
    const result = await this.db.client.aiRequest.updateMany({
      where: { id, status: { in: [...from] } },
      data: { status: to, lastProgressAt: new Date(), ...extra },
    })
    return result.count === 1
  }

  async fail(
    id: string,
    failure: RequestFailure,
    extra: Prisma.AiRequestUpdateManyMutationInput = {},
  ): Promise<boolean> {
    const result = await this.db.client.aiRequest.updateMany({
      where: { id, status: { in: ['queued', 'scoping', 'researching', 'verifying'] } },
      data: { status: 'failed', failure, finishedAt: new Date(), lastProgressAt: new Date(), ...extra },
    })
    return result.count === 1
  }

  async setScope(
    id: string,
    scope: { divisionId: string; projectId: string | null; systemId: string | null },
  ): Promise<void> {
    await this.db.client.aiRequest.update({ where: { id }, data: scope })
  }

  async propose(id: string, proposed: unknown): Promise<void> {
    await this.db.client.aiRequest.update({
      where: { id },
      data: { proposedScope: proposed as Prisma.InputJsonValue },
    })
  }

  async addToolCall(
    requestId: string,
    seq: number,
    phase: 'scoping' | 'research',
    call: ToolCallRecord,
  ): Promise<void> {
    await this.db.client.$transaction([
      this.db.client.aiToolCall.create({
        data: {
          requestId,
          seq,
          phase,
          tool: call.tool,
          args: call.args ?? {},
          returnedCitations: call.citations,
          excludedByPolicy: call.excluded,
          truncated: call.truncated,
          durationMs: call.durationMs,
          error: call.error,
        },
      }),
      this.db.client.aiRequest.update({
        where: { id: requestId },
        data: {
          toolCallCount: { increment: 1 },
          excludedByPolicy: { increment: call.excluded },
          lastProgressAt: new Date(),
        },
      }),
    ])
  }

  async toolCallCount(requestId: string): Promise<number> {
    return this.db.client.aiToolCall.count({ where: { requestId } })
  }

  async seen(requestId: string): Promise<Set<string>> {
    const rows = await this.db.client.aiToolCall.findMany({
      where: { requestId },
      select: { returnedCitations: true },
    })
    return new Set(rows.flatMap((r) => r.returnedCitations))
  }

  toolCalls(requestId: string) {
    return this.db.client.aiToolCall.findMany({ where: { requestId }, orderBy: { seq: 'asc' } })
  }

  async saveAdvice(
    requestId: string,
    advice: StoredAdvice,
    stats: { total: number; verified: number; removed: number },
  ): Promise<void> {
    const body = advice as unknown as Prisma.InputJsonValue
    await this.db.client.aiAdvice.upsert({
      where: { requestId },
      update: {
        body,
        citationTotal: stats.total,
        citationVerified: stats.verified,
        citationRemoved: stats.removed,
      },
      create: {
        requestId,
        body,
        citationTotal: stats.total,
        citationVerified: stats.verified,
        citationRemoved: stats.removed,
      },
    })
  }

  async resolveFinding(
    requestId: string,
    seq: number,
    resolution: 'dismissed' | 'open' | 'applied',
    actorId: string,
  ): Promise<boolean> {
    const result = await this.db.client.aiDraftFinding.updateMany({
      where: { requestId, seq },
      data: {
        resolution,
        resolvedBy: resolution === 'open' ? null : actorId,
        resolvedAt: resolution === 'open' ? null : new Date(),
      },
    })
    return result.count === 1
  }

  findings(requestId: string) {
    return this.db.client.aiDraftFinding.findMany({ where: { requestId }, orderBy: { seq: 'asc' } })
  }

  /** 초안 버전의 마지막 완료 점검(FR-015) */
  lastCheck(versionId: string) {
    return this.db.client.aiRequest.findFirst({
      where: { targetVersionId: versionId, kind: 'draft_check', status: 'completed' },
      orderBy: { finishedAt: 'desc' },
      select: {
        id: true,
        finishedAt: true,
        findings: { where: { resolution: 'open' }, select: { seq: true } },
      },
    })
  }

  async feedback(id: string, rating: 'helpful' | 'not_helpful', comment: string | null): Promise<void> {
    await this.db.client.aiRequest.update({
      where: { id },
      data: { feedback: rating, feedbackComment: comment, feedbackAt: new Date() },
    })
  }

  async projectSystems(projectId: string): Promise<string[]> {
    const rows = await this.db.client.projectSystem.findMany({
      where: { projectId },
      select: { systemId: true },
    })
    return rows.map((r) => r.systemId)
  }

  async divisionId(code: string): Promise<string | null> {
    return (await this.db.client.division.findUnique({ where: { code }, select: { id: true } }))?.id ?? null
  }
}
