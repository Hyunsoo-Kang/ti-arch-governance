import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import type { Prisma } from '../../../generated/prisma/client.js'
import { isUniqueViolation } from '../../../shared/prisma/errors.js'
import { AuditRecorder } from '../../audit/index.js'
import { CHAT_INPUT_LIMITS, STREAMING_PER_USER } from '../domain/chat-turn.js'
import { CHAT_STALE_MS, kstDayStart, quotaExceeded, quotaResetAt } from '../domain/quota.js'
import { redact } from '../domain/redaction.js'
import type { FeedbackRating } from '../domain/request.js'
import { AiSettingsStore, type Settings } from '../infrastructure/ai-settings.store.js'
import { ChatStore } from '../infrastructure/chat.store.js'
import type { TurnRecord } from './turn-record.js'
import { type ContextChip, ChatContexts, type ContextInput } from './chat-context.js'
import { ChatRunner } from './chat-runner.js'
import { ADVISOR_MODEL, type AdvisorModel, assertAiAvailable } from './ports.js'
import { CHAT_PROMPT_VERSION } from './prompts.js'
import { TransferPolicy } from './transfer-policy.js'

export interface AskInput {
  conversationId?: string | undefined
  question: string
  context?: ContextInput[] | undefined
}

const titleOf = (question: string) =>
  question.length > CHAT_INPUT_LIMITS.titleChars
    ? `${question.slice(0, CHAT_INPUT_LIMITS.titleChars)}…`
    : question

function checkedQuestion(input: AskInput): string {
  const question = input.question.trim()
  if (!question) throw invalidField('question', '질문을 넣어 주세요')
  if (question.length > CHAT_INPUT_LIMITS.questionChars)
    throw invalidField('question', `질문은 ${CHAT_INPUT_LIMITS.questionChars.toLocaleString()}자까지입니다`)
  if ((input.context?.length ?? 0) > CHAT_INPUT_LIMITS.contextChips)
    throw invalidField('context', `맥락은 ${CHAT_INPUT_LIMITS.contextChips}개까지입니다`)
  return question
}

/** 채팅 접수·멈춤·평가·보관(008 FR-003·FR-009·FR-017·FR-023·FR-026) */
@Injectable()
export class ChatService {
  constructor(
    @Inject(ChatStore) private readonly store: ChatStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(ChatContexts) private readonly contexts: ChatContexts,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(ChatRunner) private readonly runner: ChatRunner,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async chip(actor: Subject, input: ContextInput): Promise<ContextChip> {
    return this.contexts.chip(actor, input, await this.transfer.load())
  }

  /** 질문 접수: 검사 → 가림 → 대화·질문 행. 실행은 호출자가 BackgroundRunner로 건다 */
  async ask(actor: Subject, input: AskInput): Promise<TurnRecord> {
    const settings = await this.settings.read()
    assertAiAvailable(settings, this.model)
    const question = checkedQuestion(input)
    if (input.conversationId) await this.ownConversation(actor, input.conversationId)
    await this.requireCapacity(actor, settings)
    const context = await this.chips(actor, input.context ?? [])
    const masked = redact(question)
    try {
      return await this.store.createTurn({
        conversationId: input.conversationId ?? null,
        ownerId: actor.userId,
        title: titleOf(masked.text),
        questionText: question,
        redactions: masked.redactions,
        context: context as unknown as Prisma.InputJsonValue,
        promptVersion: CHAT_PROMPT_VERSION,
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw new DomainError('ai-busy', '앞 질문이 진행 중')
      throw error
    }
  }

  async stop(actor: Subject, turnId: string): Promise<void> {
    await this.ownTurn(actor, turnId)
    await this.store.requestStop(turnId)
    this.runner.stop(turnId)
  }

  async feedback(actor: Subject, turnId: string, value: FeedbackRating | null): Promise<void> {
    await this.ownTurn(actor, turnId)
    await this.store.feedback(turnId, value)
  }

  async archive(actor: Subject, conversationId: string): Promise<void> {
    const conversation = await this.ownConversation(actor, conversationId)
    if (await this.store.archive(conversationId))
      await this.audit.record({
        action: 'chat.archived',
        targetType: 'ai_conversation',
        targetId: conversationId,
        after: { turnCount: conversation.turnCount },
      })
  }

  private async requireCapacity(actor: Subject, settings: Settings): Promise<void> {
    const now = new Date()
    const used = await this.store.countSince(actor.userId, kstDayStart(now))
    if (quotaExceeded(used, settings.chatDailyLimit))
      throw new DomainError('ai-quota-exceeded', '하루 채팅 한도 초과', {
        data: { resetsAt: quotaResetAt(now).toISOString(), dailyLimit: settings.chatDailyLimit },
      })
    const live = await this.store.streamingCount(actor.userId, new Date(now.getTime() - CHAT_STALE_MS))
    if (live >= STREAMING_PER_USER) throw new DomainError('ai-busy', '진행 중인 질문이 많음')
  }

  private async chips(actor: Subject, inputs: readonly ContextInput[]): Promise<ContextChip[]> {
    const gate = await this.transfer.load()
    const chips: ContextChip[] = []
    for (const input of inputs) chips.push(await this.contexts.chip(actor, input, gate))
    return chips
  }

  private async ownConversation(actor: Subject, id: string) {
    const conversation = await this.store.conversation(id)
    if (conversation?.ownerId !== actor.userId) throw new DomainError('not-found', '대화 없음')
    return conversation
  }

  private async ownTurn(actor: Subject, id: string): Promise<TurnRecord> {
    const turn = await this.store.turn(id)
    if (turn?.ownerId !== actor.userId) throw new DomainError('not-found', '질문 없음')
    return turn
  }
}
