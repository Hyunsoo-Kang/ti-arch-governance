import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import type { Prisma } from '../../../generated/prisma/client.js'
import { AuditRecorder } from '../../audit/index.js'
import { CHAT_STALE_MS, kstDayStart, quotaExceeded, quotaResetAt } from '../domain/quota.js'
import { redact } from '../domain/redaction.js'
import { AdvisorStore, type TurnRow } from '../infrastructure/advisor.store.js'
import { CONTEXT_MAX, type ContextChip, ChatContexts, type ContextInput } from './chat-context.js'
import { ChatRunner } from './chat-runner.js'
import { ADVISOR_MODEL, type AdvisorModel } from './ports.js'
import { CHAT_PROMPT_VERSION } from './prompts.js'
import { TransferPolicy } from './transfer-policy.js'

export const QUESTION_MAX = 4000
/** 사용자당 동시에 진행 중인 질문 수(research R7) */
export const STREAMING_PER_USER = 2
const TITLE_CHARS = 60

const invalid = (field: string, message: string) =>
  new DomainError('validation', message, { errors: [{ field, message }] })

/** 채팅 접수·멈춤·평가·보관(008 FR-003·FR-009·FR-017·FR-023·FR-026) */
@Injectable()
export class ChatService {
  constructor(
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(ChatContexts) private readonly contexts: ChatContexts,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(ChatRunner) private readonly runner: ChatRunner,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  /** 맥락 칩 하나 풀기(GET /chat/context) */
  async chip(actor: Subject, input: ContextInput): Promise<ContextChip> {
    return this.contexts.chip(actor, input, await this.transfer.load())
  }

  /** 질문 접수: 검사 → 가림 → 대화·질문 행. 실행은 호출자가 BackgroundRunner로 건다 */
  async ask(
    actor: Subject,
    input: { conversationId?: string | undefined; question: string; context?: ContextInput[] | undefined },
  ): Promise<TurnRow> {
    const settings = await this.store.settings()
    if (!settings.enabled) throw new DomainError('ai-disabled', 'AI 기능이 꺼져 있음')
    if (!this.model.configured(settings.primaryProvider))
      throw new DomainError('ai-unavailable', '제공자 키 없음')
    const question = input.question.trim()
    if (!question) throw invalid('question', '질문을 넣어 주세요')
    if (question.length > QUESTION_MAX)
      throw invalid('question', `질문은 ${QUESTION_MAX.toLocaleString()}자까지입니다`)
    if ((input.context?.length ?? 0) > CONTEXT_MAX)
      throw invalid('context', `맥락은 ${CONTEXT_MAX}개까지입니다`)
    if (input.conversationId) {
      const conversation = await this.store.conversation(input.conversationId)
      if (conversation?.ownerId !== actor.userId) throw new DomainError('not-found', '대화 없음')
    }
    const now = new Date()
    const used = await this.store.chatCountSince(actor.userId, kstDayStart(now))
    if (quotaExceeded(used, settings.chatDailyLimit))
      throw new DomainError('ai-quota-exceeded', '하루 채팅 한도 초과', {
        data: { resetsAt: quotaResetAt(now).toISOString(), dailyLimit: settings.chatDailyLimit },
      })
    const live = await this.store.streamingCount(actor.userId, new Date(now.getTime() - CHAT_STALE_MS))
    if (live >= STREAMING_PER_USER) throw new DomainError('ai-busy', '진행 중인 질문이 많음')
    const gate = await this.transfer.load()
    const context: ContextChip[] = []
    for (const c of input.context ?? []) context.push(await this.contexts.chip(actor, c, gate))
    const masked = redact(question)
    try {
      return await this.store.createTurn({
        conversationId: input.conversationId ?? null,
        ownerId: actor.userId,
        title: masked.text.length > TITLE_CHARS ? `${masked.text.slice(0, TITLE_CHARS)}…` : masked.text,
        questionText: question,
        redactions: masked.redactions,
        context: context as unknown as Prisma.InputJsonValue,
        promptVersion: CHAT_PROMPT_VERSION,
      })
    } catch (error) {
      // 같은 대화에 진행 중 질문은 하나(부분 유일 인덱스)
      if ((error as { code?: string }).code === 'P2002') throw new DomainError('ai-busy', '앞 질문이 진행 중')
      throw error
    }
  }

  async stop(actor: Subject, turnId: string): Promise<void> {
    const turn = await this.store.turn(turnId)
    if (turn?.ownerId !== actor.userId) throw new DomainError('not-found', '질문 없음')
    await this.store.requestStop(turnId)
    this.runner.stop(turnId)
  }

  async feedback(actor: Subject, turnId: string, value: 'helpful' | 'not_helpful' | null): Promise<void> {
    const turn = await this.store.turn(turnId)
    if (turn?.ownerId !== actor.userId) throw new DomainError('not-found', '질문 없음')
    await this.store.turnFeedback(turnId, value)
  }

  async archive(actor: Subject, conversationId: string): Promise<void> {
    const conversation = await this.store.conversation(conversationId)
    if (conversation?.ownerId !== actor.userId) throw new DomainError('not-found', '대화 없음')
    if (await this.store.archive(conversationId))
      await this.audit.record({
        action: 'chat.archived',
        targetType: 'ai_conversation',
        targetId: conversationId,
        after: { turnCount: conversation.turnCount },
      })
  }
}
