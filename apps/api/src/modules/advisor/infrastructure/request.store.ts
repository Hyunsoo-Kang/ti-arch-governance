import { readTagged } from '../../../shared/json/stored.js'
import type { StoredAdvice } from '../domain/advice.js'
import { type ProposedScope, readProposedScope } from '../domain/proposed-scope.js'
import type { RequestRecord, ToolCallEntry } from '../domain/request-record.js'
import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea } from '../../../shared/authz/index.js'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { Redactions } from '../domain/redaction.js'
import {
  type FeedbackRating,
  type RequestFailure,
  type RequestKind,
  type RequestStatus,
  AWAITING_SCOPE_MS,
  sourcesOf,
} from '../domain/request.js'
import type { ToolCallRecord } from '../application/tools/tool-kit.js'
import { toolCallEntry, toolCallRow, toolCallSelect } from './tool-call-row.js'

/** 전이에 함께 싣는 값 — 실행 결과 메타, 확정된 범위, 범위 제안 */
export interface Transition {
  provider?: string
  model?: string
  fallbackUsed?: boolean
  limitReached?: boolean
  divisionId?: string
  projectId?: string | null
  systemId?: string | null
  areas?: ArchitectArea[]
  proposedScope?: ProposedScope
}

const requestSelect = {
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

type Row = Prisma.AiRequestGetPayload<{ select: typeof requestSelect }>

/** DB 행 → 응용 모델. JSON 열은 여기서 한 번 확인한다(권고 본문은 형식 태그까지) */
function toRecord(row: Row): RequestRecord {
  const { targetVersion, advice, redactions, proposedScope, ...rest } = row
  return {
    ...rest,
    redactions: redactions as Partial<Redactions>,
    proposedScope: readProposedScope(proposedScope),
    target: targetVersion ? { code: targetVersion.artifact.code, versionNo: targetVersion.versionNo } : null,
    advice: advice
      ? {
          body: readTagged<StoredAdvice>(advice.body, 'advice@1'),
          citationTotal: advice.citationTotal,
          citationVerified: advice.citationVerified,
          citationRemoved: advice.citationRemoved,
        }
      : null,
  }
}

export type ToolPhase = 'scoping' | 'research'

export interface NewRequest {
  kind: RequestKind
  requesterId: string
  requirementText: string
  redactions: Redactions
  divisionId: string | null
  projectId: string | null
  systemId: string | null
  areas: ArchitectArea[]
  targetVersionId: string | null
  inputHash: string
  regenerateOfId: string | null
  promptVersion: string
}

export interface RequestFilter {
  requesterId: string
  kind?: RequestKind | undefined
  status?: RequestStatus | undefined
  feedback?: FeedbackRating | 'none' | undefined
  q?: string | undefined
}

function whereOf(filter: RequestFilter): Prisma.AiRequestWhereInput {
  const q = filter.q?.trim()
  return {
    requesterId: filter.requesterId,
    ...(filter.kind ? { kind: filter.kind } : {}),
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.feedback === 'none'
      ? { feedback: null }
      : filter.feedback
        ? { feedback: filter.feedback }
        : {}),
    ...(q
      ? {
          OR: [
            { requirementText: { contains: q, mode: 'insensitive' } },
            { project: { name: { contains: q, mode: 'insensitive' } } },
            { division: { name: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {}),
  }
}

/** AI 요청 행과 그 조사 기록(data-model AiRequest·AiToolCall) */
@Injectable()
export class RequestStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  async get(id: string): Promise<RequestRecord | null> {
    const row = await this.db.client.aiRequest.findUnique({ where: { id }, select: requestSelect })
    return row ? toRecord(row) : null
  }

  async page(
    filter: RequestFilter,
    page: { skip: number; take: number },
  ): Promise<[number, RequestRecord[]]> {
    const where = whereOf(filter)
    const [total, rows] = await Promise.all([
      this.db.client.aiRequest.count({ where }),
      this.db.client.aiRequest.findMany({
        where,
        select: requestSelect,
        orderBy: { createdAt: 'desc' },
        ...page,
      }),
    ])
    return [total, rows.map(toRecord)]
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

  /** 같은 입력으로 아직 진행 중인 요청(다시 만들기 제외). 부분 유일 인덱스가 둘을 막는다 */
  async running(requesterId: string, inputHash: string): Promise<string | null> {
    const row = await this.db.client.aiRequest.findFirst({
      where: { requesterId, inputHash, finishedAt: null, regenerateOfId: null },
      select: { id: true },
    })
    return row?.id ?? null
  }

  async create(data: NewRequest): Promise<string> {
    const row = await this.db.client.aiRequest.create({ data, select: { id: true } })
    return row.id
  }

  /**
   * 상태 전이. 출발 상태는 도메인 전이표(sourcesOf)에서 얻어 조건부로 바꾸고(경합 방지), 상태와 짝인 열
   * (조사 시작 시각·근거 기준 시각, 종료 시각)은 여기서 함께 쓴다. 범위·제안 같은 전이에 딸린 값도 같은 갱신에 싣는다.
   */
  async move(id: string, to: Exclude<RequestStatus, 'failed'>, changes: Transition = {}): Promise<boolean> {
    const now = new Date()
    const { proposedScope, ...rest } = changes
    const result = await this.db.client.aiRequest.updateMany({
      where: { id, status: { in: sourcesOf(to) } },
      data: {
        ...rest,
        ...(proposedScope === undefined ? {} : { proposedScope }),
        ...(to === 'researching' ? { groundsAsOf: now, startedAt: now } : {}),
        ...(to === 'completed' || to === 'canceled' ? { finishedAt: now } : {}),
        status: to,
        lastProgressAt: now,
      },
    })
    return result.count === 1
  }

  /** 오래 확인하지 않은 범위 확인 대기를 만료(취소)하고, 만료한 요청을 돌려준다(전이표의 만료) */
  async expireAbandoned(
    where: { id?: string; requesterId?: string; inputHash?: string },
    now: Date,
  ): Promise<{ id: string; requesterId: string }[]> {
    return this.db.client.aiRequest.updateManyAndReturn({
      where: {
        ...where,
        status: 'awaiting_scope',
        lastProgressAt: { lt: new Date(now.getTime() - AWAITING_SCOPE_MS) },
      },
      data: { status: 'canceled', finishedAt: now, lastProgressAt: now },
      select: { id: true, requesterId: true },
    })
  }

  async statusOf(id: string): Promise<RequestStatus | null> {
    const row = await this.db.client.aiRequest.findUnique({ where: { id }, select: { status: true } })
    return row?.status ?? null
  }

  async fail(id: string, failure: RequestFailure, extra: { fallbackUsed?: boolean } = {}): Promise<boolean> {
    const now = new Date()
    const result = await this.db.client.aiRequest.updateMany({
      where: { id, status: { in: sourcesOf('failed') } },
      data: { status: 'failed', failure, finishedAt: now, lastProgressAt: now, ...extra },
    })
    return result.count === 1
  }

  async feedback(id: string, rating: FeedbackRating, comment: string | null): Promise<void> {
    await this.db.client.aiRequest.update({
      where: { id },
      data: { feedback: rating, feedbackComment: comment, feedbackAt: new Date() },
    })
  }

  async addToolCall(requestId: string, seq: number, phase: ToolPhase, call: ToolCallRecord): Promise<void> {
    await this.db.client.$transaction([
      this.db.client.aiToolCall.create({ data: { requestId, seq, phase, ...toolCallRow(call) } }),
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

  toolCallCount(requestId: string): Promise<number> {
    return this.db.client.aiToolCall.count({ where: { requestId } })
  }

  /** 도구 결과로 본 인용(인용 검증의 seen, research R5) */
  async seen(requestId: string): Promise<Set<string>> {
    const rows = await this.db.client.aiToolCall.findMany({
      where: { requestId },
      select: { returnedCitations: true },
    })
    return new Set(rows.flatMap((r) => r.returnedCitations))
  }

  async toolCalls(requestId: string): Promise<ToolCallEntry[]> {
    const rows = await this.db.client.aiToolCall.findMany({
      where: { requestId },
      orderBy: { seq: 'asc' },
      select: toolCallSelect,
    })
    return rows.map(toolCallEntry)
  }

  async progress(requestId: string): Promise<{ examined: number; lastTool: string | null }> {
    const calls = await this.db.client.aiToolCall.findMany({
      where: { requestId },
      orderBy: { seq: 'desc' },
      select: { tool: true, returnedCitations: true },
    })
    return {
      examined: new Set(calls.flatMap((c) => c.returnedCitations)).size,
      lastTool: calls[0]?.tool ?? null,
    }
  }
}
