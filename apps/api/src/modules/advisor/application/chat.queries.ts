import { type ToolInput, toolInputOf } from '../domain/tool-input.js'
import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { authorizeAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { chatTurnStale, kstDayStart, quotaResetAt } from '../domain/quota.js'
import { redact } from '../domain/redaction.js'
import { LONG_CONVERSATION } from '../domain/chat-history.js'
import type { ChatTurnStatus } from '../domain/chat-turn.js'
import type { FeedbackRating } from '../domain/request.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { ChatStore } from '../infrastructure/chat.store.js'
import type { TurnRecord } from './turn-record.js'
import { ArtifactDigests, cachedDigests } from './artifact-digest.js'
import type { ContextChip } from './chat-context.js'
import type { RemovedReason, StoredCitation } from '../domain/advice.js'
import type { StoredChatAnswer, StoredChatBlock, TechnologyFact } from './chat-verifier.js'
import { supportSummary, supportView } from './claim-support.js'
import { citationBase } from './tools/tool-kit.js'

export interface ChatStepView {
  seq: number
  tool: string
  /** 모델이 만든 원본 인자(감사 표시용) */
  args: unknown
  input: ToolInput
  status: 'running' | 'done' | 'error'
  resultCount: number | null
  citations: string[]
  durationMs: number | null
}

export interface ChatTurnView {
  id: string
  conversationId: string
  seq: number
  status: ChatTurnStatus
  failure: string | null
  question: string
  redactions: Record<string, number>
  context: Omit<ContextChip, 'tool'>[]
  steps: ChatStepView[]
  draftText: string | null
  answer: ChatAnswerView | null
  technologyFacts: TechnologyFact[]
  verifiedRate: number | null
  limitReached: boolean
  feedback: FeedbackRating | null
  createdAt: string
  finishedAt: string | null
}

/** 지운 인용은 ref를 싣지 않는다(존재 비노출, 007 R5) */
type CitationView = StoredCitation | { verdict: 'removed'; removedReason?: RemovedReason }

export type ChatAnswerView = Omit<StoredChatAnswer, 'blocks'> & {
  blocks: (Omit<StoredChatBlock, 'support' | 'citations'> & {
    citations: CitationView[]
    support?: NonNullable<ReturnType<typeof supportView>>
  })[]
  support?: NonNullable<ReturnType<typeof supportSummary>>
}

/** 본인 것 또는 audit.read. 볼 수 없으면 없는 것과 같다 */
function readable<T extends { ownerId: string }>(actor: Subject, row: T | null, missing: string): T {
  if (!row || (row.ownerId !== actor.userId && !authorizeAdmin(actor, 'audit.read')))
    throw new DomainError('not-found', missing)
  return row
}

export const chipView = ({ tool: _tool, ...chip }: ContextChip): Omit<ContextChip, 'tool'> => chip

/** 채팅 조회(008 FR-016·FR-017). 본인 것만, audit.read는 가린 질문으로 읽는다. 진행 중 90초 넘은 질문은 읽을 때 실패로 끝낸다 */
@Injectable()
export class ChatQueries {
  constructor(
    @Inject(ChatStore) private readonly store: ChatStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async usage(actor: Subject) {
    const now = new Date()
    const settings = await this.settings.read()
    return {
      todayUsed: await this.store.countSince(actor.userId, kstDayStart(now)),
      dailyLimit: settings.chatDailyLimit,
      resetsAt: quotaResetAt(now).toISOString(),
    }
  }

  async conversations(actor: Subject, limit: number, before: Date | null) {
    const rows = await this.store.conversations(actor.userId, limit, before)
    const now = new Date()
    return {
      items: rows.map((c) => ({
        id: c.id,
        title: c.title,
        turnCount: c.turnCount,
        lastTurnAt: c.lastTurnAt.toISOString(),
        streaming: c.turns.some((t) => !chatTurnStale(t.startedAt, now)),
        long: c.turnCount > LONG_CONVERSATION,
      })),
      usage: await this.usage(actor),
    }
  }

  async conversation(actor: Subject, id: string) {
    const row = readable(actor, await this.store.conversation(id), '대화 없음')
    const owner = row.ownerId === actor.userId
    const turns = await Promise.all((await this.store.turns(id)).map((t) => this.view(actor, t, owner)))
    return {
      id: row.id,
      title: row.title,
      turnCount: row.turnCount,
      lastTurnAt: row.lastTurnAt.toISOString(),
      streaming: turns.some((t) => t.status === 'streaming'),
      long: row.turnCount > LONG_CONVERSATION,
      archived: row.archivedAt !== null,
      turns,
    }
  }

  async turn(actor: Subject, id: string): Promise<ChatTurnView> {
    const row = readable(actor, await this.store.turn(id), '질문 없음')
    return this.view(actor, row, row.ownerId === actor.userId)
  }

  /** 질문 행 → 화면 모양. owner가 아니면 질문은 가린 글 */
  async view(actor: Subject, row: TurnRecord, owner = row.ownerId === actor.userId): Promise<ChatTurnView> {
    let status = row.status
    let failure: string | null = row.failure
    if (status === 'streaming' && chatTurnStale(row.startedAt, new Date())) {
      // 멈춘 답변의 시간 초과도 실패와 같이 감사를 남긴다
      const timedOut = await this.db.transaction(async () => {
        if (!(await this.store.finishTurn(row.id, 'failed', { failure: 'timeout' }))) return false
        await this.audit.record({
          action: 'chat.failed',
          targetType: 'ai_chat_turn',
          targetId: row.id,
          actorId: row.ownerId,
          after: { conversationId: row.conversationId, seq: row.seq, failure: 'timeout' },
        })
        return true
      })
      if (timedOut) {
        status = 'failed'
        failure = 'timeout'
      }
    }
    const calls = await this.store.toolCalls(row.id)
    return {
      id: row.id,
      conversationId: row.conversationId,
      seq: row.seq,
      status,
      failure,
      question: owner ? row.questionText : redact(row.questionText).text,
      redactions: row.redactions,
      context: row.context.map(({ tool: _tool, ...chip }) => chip),
      steps: calls.map((c) => ({
        seq: c.seq,
        tool: c.tool,
        args: c.args,
        input: toolInputOf(c.args),
        status: c.error ? 'error' : 'done',
        resultCount: c.error ? null : c.returnedCitations.length,
        citations: c.returnedCitations,
        durationMs: c.durationMs,
      })),
      draftText: status === 'streaming' ? row.answerText : null,
      answer: row.answer ? await this.visible(actor, row.answer) : null,
      technologyFacts: row.technologyFacts,
      verifiedRate: row.verifiedRate,
      limitReached: row.limitReached,
      feedback: row.feedback,
      createdAt: row.createdAt.toISOString(),
      finishedAt: row.finishedAt?.toISOString() ?? null,
    }
  }

  /**
   * 지운 인용은 ref를 싣지 않는다(존재 비노출, 007 R5). 저장 뒤 지금은 볼 수 없게 된 인용도 가린다(Edge Case).
   */
  private async visible(actor: Subject, answer: StoredChatAnswer): Promise<ChatAnswerView> {
    const load = cachedDigests(this.digests, actor)
    const readable = (ref: string) => load(citationBase(ref)).then(Boolean)
    const blocks = await Promise.all(
      answer.blocks.map(async (b) => ({
        ...b,
        citations: await Promise.all(
          b.citations.map(async (c): Promise<CitationView> => {
            if (c.verdict === 'removed')
              return { verdict: 'removed', ...(c.removedReason ? { removedReason: c.removedReason } : {}) }
            return (await readable(c.ref))
              ? c
              : { verdict: 'removed', removedReason: 'not_found_or_forbidden' }
          }),
        ),
      })),
    )
    const summary = supportSummary(answer.blocks.map((b) => b.support))
    return {
      ...answer,
      blocks: blocks.map(({ support, ...b }) => {
        const view = supportView(support)
        return view ? { ...b, support: view } : b
      }),
      ...(summary ? { support: summary } : {}),
    }
  }
}
