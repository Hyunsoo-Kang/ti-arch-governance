import { Inject, Injectable, Logger } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { Prisma } from '../../../generated/prisma/client.js'
import type { Subject } from '../../../shared/authz/index.js'
import { AuditRecorder } from '../../audit/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import type { RequestFailure } from '../domain/request.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { ChatStore } from '../infrastructure/chat.store.js'
import type { TurnRecord } from './turn-record.js'
import { ChatDraft } from './chat-draft.js'
import { ChatMessages, turnChips } from './chat-messages.js'
import { type ChatToolState, ChatTools } from './chat-tools.js'
import { type ChatStepView, type ChatTurnView, ChatQueries } from './chat.queries.js'
import { ChatVerifier } from './chat-verifier.js'
import { ClaimSupportJudge } from './claim-support.js'
import { ADVISOR_MODEL, type AdvisorModel, type ChatRunResult, ModelFailure, modelChoices } from './ports.js'
import { CHAT_INSTRUCTIONS } from './prompts.js'
import { CHAT_LIMITS } from './run-limits.js'
import { TransferPolicy } from './transfer-policy.js'
import { optional } from '../../../shared/errors/missing.js'

/** 흘려 보내는 이벤트(contracts/openapi.yaml ChatStreamEvent, turn은 컨트롤러가 먼저 보낸다) */
export type ChatEvent =
  | { type: 'step'; step: ChatStepView }
  | { type: 'delta'; text: string }
  | { type: 'answer'; turn: ChatTurnView }
  | { type: 'error'; failure: string; message: string }

export type ChatListener = (event: ChatEvent) => void

const ERROR_MESSAGE: Readonly<Record<RequestFailure, string>> = {
  timeout: '답이 너무 오래 걸려 멈췄습니다. 질문을 나눠 다시 물어 주세요.',
  provider_error: '지금 AI가 답할 수 없습니다. 잠시 뒤 다시 시도해 주세요.',
  invalid_output: 'AI 답을 읽지 못했습니다. 다시 시도해 주세요.',
}

interface TurnRun {
  turn: TurnRecord
  started: number
  state: ChatToolState
  draft: ChatDraft
  abort: AbortController
  emit: ChatListener
}

const listenerSafe =
  (listen: ChatListener): ChatListener =>
  (event) => {
    try {
      listen(event)
    } catch {
      // 응답이 끊겨도 생성은 끝까지 간다
    }
  }

/**
 * 채팅 질문 하나를 끝까지 돌린다(008 research R1·R6): 맥락·이어 묻기 입력 → 도구 조사·글 흘림(진행은 DB) → 블록 인용 검증 → 저장·감사.
 * 실패는 질문을 failed로 남기고 다시 던지지 않는다(백그라운드 실행).
 */
@Injectable()
export class ChatRunner {
  private readonly logger = new Logger('chat')
  /** 같은 인스턴스의 멈춤 요청을 바로 전달한다(다른 인스턴스는 DB 확인) */
  private readonly running = new Map<string, AbortController>()

  constructor(
    @Inject(ChatStore) private readonly store: ChatStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(ChatTools) private readonly tools: ChatTools,
    @Inject(ChatMessages) private readonly messages: ChatMessages,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(ChatVerifier) private readonly verifier: ChatVerifier,
    @Inject(ChatQueries) private readonly queries: ChatQueries,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(ClaimSupportJudge) private readonly support: ClaimSupportJudge,
    @Inject(Database) private readonly db: Database,
  ) {}

  stop(turnId: string): void {
    this.running.get(turnId)?.abort()
  }

  async run(turnId: string, listen: ChatListener = () => undefined): Promise<void> {
    const turn = await this.store.turn(turnId)
    if (!turn || turn.status !== 'streaming') return
    const abort = new AbortController()
    this.running.set(turnId, abort)
    const run: TurnRun = {
      turn,
      started: Date.now(),
      state: { steps: 0, facts: [] },
      abort,
      emit: listenerSafe(listen),
      draft: new ChatDraft(
        (text) => this.store.saveDraftText(turnId, text),
        async () => {
          if (await this.store.stopRequested(turnId)) abort.abort()
        },
      ),
    }
    try {
      await this.answer(run)
    } catch (error) {
      await this.fail(run, ModelFailure.of(error))
    } finally {
      this.running.delete(turnId)
    }
  }

  private async answer(run: TurnRun): Promise<void> {
    const { turn, draft } = run
    const actor = await this.subjects.load(turn.ownerId)
    if (!actor?.active) throw new ModelFailure('provider_error', '질문자를 읽을 수 없음')
    const result = await this.stream(actor, run)
    draft.flush(true)
    await draft.settled()
    const stopped = result.aborted || (await this.store.stopRequested(turn.id))
    await this.finish(actor, run, result, stopped)
  }

  private async stream(actor: Subject, run: TurnRun): Promise<ChatRunResult> {
    const { turn, state, abort, emit, draft } = run
    const settings = await this.settings.read()
    const gate = await this.transfer.load()
    const tools = this.tools.forTurn(actor, gate, {
      turnId: turn.id,
      state,
      abort,
      onStep: (step) => emit({ type: 'step', step }),
    })
    return this.model.stream(
      {
        instructions: CHAT_INSTRUCTIONS,
        messages: await this.messages.build(actor, turn, tools),
        tools,
        maxToolCalls: CHAT_LIMITS.maxToolCalls,
        timeoutMs: CHAT_LIMITS.timeoutMs,
        ...modelChoices(settings, this.model),
        signal: abort.signal,
      },
      {
        delta: (text) => {
          emit({ type: 'delta', text })
          draft.append(text)
        },
      },
    )
  }

  private async finish(actor: Subject, run: TurnRun, result: ChatRunResult, stopped: boolean): Promise<void> {
    const { turn, state, emit } = run
    const seen = await this.store.conversationSeen(turn.conversationId)
    const { answer, text } = await this.verifier.verify(result.text, { actor, seen, facts: state.facts })
    if (!stopped) {
      const support = await optional(
        this.support.forChat(actor, answer, turn.id),
        this.logger,
        '채팅 근거 보강',
      )
      if (support) this.support.applyToChat(answer, support)
    }
    const stats = answer.stats
    const modelMeta = {
      provider: result.provider,
      model: result.model,
      fallbackUsed: result.fallbackUsed,
      limitReached: result.limitReached,
    }
    // 답변 저장과 감사는 한 트랜잭션 — 감사가 실패하면 저장도 되돌려 '저장된 답에 오류 표시'가 생기지 않게
    const finished = await this.db.transaction(async () => {
      const moved = await this.store.finishTurn(turn.id, stopped ? 'stopped' : 'completed', {
        answerText: text,
        answer: answer as unknown as Prisma.InputJsonObject,
        technologyFacts: state.facts as unknown as Prisma.InputJsonArray,
        ...modelMeta,
        verifiedRate: stats.total > 0 ? stats.verified / stats.total : null,
        removedCitations: stats.removed,
      })
      if (moved)
        await this.record(stopped ? 'chat.stopped' : 'chat.answered', run, { ...modelMeta, citations: stats })
      return moved
    })
    if (!finished) return
    const saved = await this.store.turn(turn.id)
    if (saved) emit({ type: 'answer', turn: await this.queries.view(actor, saved, true) })
  }

  private async fail(run: TurnRun, failure: ModelFailure): Promise<void> {
    const { turn, draft, emit } = run
    this.logger.warn(`채팅 ${turn.id} 실패: ${failure.kind} ${failure.message}`)
    await draft.settled().catch(() => undefined)
    await this.db.transaction(async () => {
      const moved = await this.store.finishTurn(turn.id, 'failed', {
        failure: failure.kind,
        answerText: draft.text,
        fallbackUsed: failure.fallbackUsed,
      })
      if (moved)
        await this.record('chat.failed', run, { failure: failure.kind, fallbackUsed: failure.fallbackUsed })
    })
    emit({ type: 'error', failure: failure.kind, message: ERROR_MESSAGE[failure.kind] })
  }

  private async record(action: string, run: TurnRun, data: Record<string, unknown>): Promise<void> {
    const { turn, started, state } = run
    await this.audit.record({
      action,
      targetType: 'ai_chat_turn',
      targetId: turn.id,
      actorId: turn.ownerId,
      after: {
        conversationId: turn.conversationId,
        seq: turn.seq,
        context: turnChips(turn).map((c) => ({ kind: c.kind, ref: c.ref, draft: c.draft })),
        redactions: turn.redactions,
        toolCalls: state.steps,
        ms: Date.now() - started,
        ...data,
      },
    })
  }
}
