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
  chatDailyLimit: number
  layoutEnabled: boolean
  judgeClaims: boolean
  judgeScope: boolean
  judgeAdrCheck: boolean
  judgeCompliance: boolean
  version: number
}

export type ChatStatus = 'streaming' | 'completed' | 'stopped' | 'failed'

export const turnSelect = {
  id: true,
  conversationId: true,
  ownerId: true,
  seq: true,
  status: true,
  failure: true,
  questionText: true,
  redactions: true,
  context: true,
  answerText: true,
  answer: true,
  technologyFacts: true,
  provider: true,
  model: true,
  fallbackUsed: true,
  limitReached: true,
  verifiedRate: true,
  removedCitations: true,
  feedback: true,
  stopRequestedAt: true,
  startedAt: true,
  finishedAt: true,
  createdAt: true,
} as const satisfies Prisma.AiChatTurnSelect

export type TurnRow = Prisma.AiChatTurnGetPayload<{ select: typeof turnSelect }>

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
      chatDailyLimit: row.chatDailyLimit,
      layoutEnabled: row.layoutEnabled,
      judgeClaims: row.judgeClaims,
      judgeScope: row.judgeScope,
      judgeAdrCheck: row.judgeAdrCheck,
      judgeCompliance: row.judgeCompliance,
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

  /** 권고 화면 배치(009). 권고 1:1, 다시 만들면 덮어쓴다 */
  async saveSurface(data: {
    requestId: string
    catalogId: string
    catalogVersion: string
    components: unknown[]
    fallbackReason: 'disabled' | 'empty' | 'invalid' | 'timeout' | 'provider_error' | null
    dropped: Record<string, number>
    layoutMs: number
    provider: 'anthropic' | 'google' | null
    model: string | null
    promptVersion: string
  }): Promise<void> {
    const row = {
      catalogId: data.catalogId,
      catalogVersion: data.catalogVersion,
      components: data.components as Prisma.InputJsonValue,
      fallback: data.fallbackReason !== null,
      fallbackReason: data.fallbackReason,
      componentCount: data.components.length,
      dropped: data.dropped,
      layoutMs: data.layoutMs,
      provider: data.provider,
      model: data.model,
      promptVersion: data.promptVersion,
    }
    await this.db.client.aiAdviceSurface.upsert({
      where: { requestId: data.requestId },
      update: row,
      create: { requestId: data.requestId, ...row },
    })
  }

  surface(requestId: string) {
    return this.db.client.aiAdviceSurface.findUnique({ where: { requestId } })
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

  /** 부문 목록(코드·이름). readable이 null이면 전부 */
  divisions(readable: readonly string[] | null): Promise<{ id: string; code: string; name: string }[]> {
    return this.db.client.division.findMany({
      where: readable ? { code: { in: [...readable] } } : {},
      orderBy: { sortOrder: 'asc' },
      select: { id: true, code: true, name: true },
    })
  }

  async setAreas(id: string, areas: ('AA' | 'TA' | 'DA')[]): Promise<void> {
    await this.db.client.aiRequest.update({ where: { id }, data: { areas } })
  }

  async divisionCodes(ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return []
    const rows = await this.db.client.division.findMany({
      where: { id: { in: [...ids] } },
      select: { code: true },
    })
    return rows.map((r) => r.code)
  }

  async recordJudgment(data: {
    feature: string
    purpose: string
    actorId: string
    targetType: string | null
    targetId: string | null
    ok: boolean
    model: string | null
    questions: number
    latencyMs: number
    inputTokens: number
  }): Promise<void> {
    await this.db.client.aiJudgment.create({ data })
  }

  // ── 채팅(008 data-model) ─────────────────────────────────────────

  conversation(id: string) {
    return this.db.client.aiConversation.findUnique({ where: { id } })
  }

  /** 대화를 만들거나 이어서 질문 행을 만든다. 같은 대화 진행 중 질문은 부분 유일 인덱스가 막는다(P2002) */
  async createTurn(data: {
    conversationId: string | null
    ownerId: string
    title: string
    questionText: string
    redactions: Redactions
    context: Prisma.InputJsonValue
    promptVersion: string
  }): Promise<TurnRow> {
    return this.db.transaction(async () => {
      const now = new Date()
      const conversation = data.conversationId
        ? await this.db.client.aiConversation.update({
            where: { id: data.conversationId },
            data: { turnCount: { increment: 1 }, lastTurnAt: now },
          })
        : await this.db.client.aiConversation.create({
            data: { ownerId: data.ownerId, title: data.title, turnCount: 1, lastTurnAt: now },
          })
      return this.db.client.aiChatTurn.create({
        data: {
          conversationId: conversation.id,
          ownerId: data.ownerId,
          seq: conversation.turnCount,
          questionText: data.questionText,
          redactions: data.redactions,
          context: data.context,
          promptVersion: data.promptVersion,
        },
        select: turnSelect,
      })
    })
  }

  turn(id: string): Promise<TurnRow | null> {
    return this.db.client.aiChatTurn.findUnique({ where: { id }, select: turnSelect })
  }

  turns(conversationId: string): Promise<TurnRow[]> {
    return this.db.client.aiChatTurn.findMany({
      where: { conversationId },
      orderBy: { seq: 'asc' },
      select: turnSelect,
    })
  }

  chatCountSince(ownerId: string, since: Date): Promise<number> {
    return this.db.client.aiChatTurn.count({ where: { ownerId, createdAt: { gte: since } } })
  }

  /** 진행 중 질문 수(시간 초과로 볼 것은 빼고 센다) */
  streamingCount(ownerId: string, startedAfter: Date): Promise<number> {
    return this.db.client.aiChatTurn.count({
      where: { ownerId, status: 'streaming', startedAt: { gt: startedAfter } },
    })
  }

  async saveDraftText(id: string, answerText: string): Promise<void> {
    await this.db.client.aiChatTurn.updateMany({ where: { id, status: 'streaming' }, data: { answerText } })
  }

  async requestStop(id: string): Promise<void> {
    await this.db.client.aiChatTurn.updateMany({
      where: { id, status: 'streaming', stopRequestedAt: null },
      data: { stopRequestedAt: new Date() },
    })
  }

  async stopRequested(id: string): Promise<boolean> {
    const row = await this.db.client.aiChatTurn.findUnique({
      where: { id },
      select: { stopRequestedAt: true },
    })
    return Boolean(row?.stopRequestedAt)
  }

  /** streaming에서만 끝낸다(이미 끝났으면 false) */
  async finishTurn(
    id: string,
    status: Exclude<ChatStatus, 'streaming'>,
    data: Omit<Prisma.AiChatTurnUpdateManyMutationInput, 'status'>,
  ): Promise<boolean> {
    const moved = await this.db.client.aiChatTurn.updateMany({
      where: { id, status: 'streaming' },
      data: { ...data, status, finishedAt: new Date() },
    })
    return moved.count === 1
  }

  async addTurnToolCall(turnId: string, seq: number, call: ToolCallRecord): Promise<void> {
    await this.db.client.aiToolCall.create({
      data: {
        turnId,
        seq,
        phase: 'chat',
        tool: call.tool,
        args: call.args ?? {},
        returnedCitations: call.citations,
        excludedByPolicy: call.excluded,
        truncated: call.truncated,
        durationMs: call.durationMs,
        error: call.error,
      },
    })
  }

  turnToolCalls(turnId: string) {
    return this.db.client.aiToolCall.findMany({ where: { turnId }, orderBy: { seq: 'asc' } })
  }

  /** 대화 전체의 도구 결과(채팅 인용 검증의 seen, research R5) */
  async conversationSeen(conversationId: string): Promise<Set<string>> {
    const rows = await this.db.client.aiToolCall.findMany({
      where: { turn: { conversationId } },
      select: { returnedCitations: true },
    })
    return new Set(rows.flatMap((r) => r.returnedCitations))
  }

  conversations(ownerId: string, limit: number, before: Date | null) {
    return this.db.client.aiConversation.findMany({
      where: { ownerId, archivedAt: null, ...(before ? { lastTurnAt: { lt: before } } : {}) },
      orderBy: { lastTurnAt: 'desc' },
      take: limit,
      include: { turns: { where: { status: 'streaming' }, select: { id: true, startedAt: true } } },
    })
  }

  async archive(id: string): Promise<boolean> {
    const moved = await this.db.client.aiConversation.updateMany({
      where: { id, archivedAt: null },
      data: { archivedAt: new Date() },
    })
    return moved.count === 1
  }

  async turnFeedback(id: string, feedback: 'helpful' | 'not_helpful' | null): Promise<void> {
    await this.db.client.aiChatTurn.update({ where: { id }, data: { feedback } })
  }
}
