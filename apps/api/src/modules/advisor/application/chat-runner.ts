import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { AuditRecorder } from '../../audit/index.js'
import { ProjectService } from '../../taxonomy/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { chatHistory, type PastTurn } from '../domain/chat-history.js'
import { redact } from '../domain/redaction.js'
import { AdvisorStore, type TurnRow } from '../infrastructure/advisor.store.js'
import { AdvisorTools } from './advisor-tools.js'
import { type ContextChip, ChatContexts } from './chat-context.js'
import { type ChatStepView, type ChatTurnView, ChatQueries } from './chat.queries.js'
import { ChatVerifier, type StoredChatAnswer, type TechnologyFact } from './chat-verifier.js'
import { ClaimSupportJudge } from './claim-support.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentTool,
  type ChatMessage,
  type ModelChoice,
  ModelFailure,
} from './ports.js'
import { CHAT_INSTRUCTIONS } from './prompts.js'
import type { ToolCallRecord, ToolContext } from './tools/tool-kit.js'
import { TransferPolicy, type TransferGate } from './transfer-policy.js'

/** 질문 하나의 조사 한도(FR-007) */
export const CHAT_LIMITS = { maxToolCalls: 15, timeoutMs: 60_000 } as const
/** 글 저장 묶음(research R1): 400ms 또는 200자마다 */
const FLUSH_MS = 400
const FLUSH_CHARS = 200

/** 흘려 보내는 이벤트(contracts/openapi.yaml ChatStreamEvent, turn은 컨트롤러가 먼저 보낸다) */
export type ChatEvent =
  | { type: 'step'; step: ChatStepView }
  | { type: 'delta'; text: string }
  | { type: 'answer'; turn: ChatTurnView }
  | { type: 'error'; failure: string; message: string }

export type ChatListener = (event: ChatEvent) => void

const ERROR_MESSAGE: Record<string, string> = {
  timeout: '답이 너무 오래 걸려 멈췄습니다. 질문을 나눠 다시 물어 주세요.',
  provider_error: '지금 AI가 답할 수 없습니다. 잠시 뒤 다시 시도해 주세요.',
  invalid_output: 'AI 답을 읽지 못했습니다. 다시 시도해 주세요.',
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
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AdvisorTools) private readonly tools: AdvisorTools,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(ChatContexts) private readonly contexts: ChatContexts,
    @Inject(ChatVerifier) private readonly verifier: ChatVerifier,
    @Inject(ChatQueries) private readonly queries: ChatQueries,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(ClaimSupportJudge) private readonly support: ClaimSupportJudge,
  ) {}

  stop(turnId: string): void {
    this.running.get(turnId)?.abort()
  }

  async run(turnId: string, listen: ChatListener = () => undefined): Promise<void> {
    const turn = await this.store.turn(turnId)
    if (!turn || turn.status !== 'streaming') return
    const emit: ChatListener = (event) => {
      try {
        listen(event)
      } catch {
        // 응답이 끊겨도 생성은 끝까지 간다
      }
    }
    const abort = new AbortController()
    this.running.set(turnId, abort)
    const started = Date.now()
    const state = { text: '', flushedAt: 0, flushedLength: 0, steps: 0, facts: [] as TechnologyFact[] }
    let flushing = Promise.resolve()
    const flush = (force = false) => {
      const now = Date.now()
      if (!force && now - state.flushedAt < FLUSH_MS && state.text.length - state.flushedLength < FLUSH_CHARS)
        return
      state.flushedAt = now
      state.flushedLength = state.text.length
      const snapshot = state.text
      flushing = flushing.then(async () => {
        await this.store.saveDraftText(turnId, snapshot)
        if (await this.store.stopRequested(turnId)) abort.abort()
      })
    }
    try {
      const actor = await this.subjects.load(turn.ownerId)
      if (!actor?.active) throw new ModelFailure('provider_error', '질문자를 읽을 수 없음')
      const settings = await this.store.settings()
      const gate = await this.transfer.load()
      const tools = this.chatTools(actor, gate, turnId, state, emit, abort)
      const messages = await this.messages(actor, turn, tools)
      const result = await this.model.stream(
        {
          instructions: CHAT_INSTRUCTIONS,
          messages,
          tools,
          maxToolCalls: CHAT_LIMITS.maxToolCalls,
          timeoutMs: CHAT_LIMITS.timeoutMs,
          primary: { provider: settings.primaryProvider, model: settings.primaryModel },
          fallback: this.fallback(settings),
          signal: abort.signal,
        },
        {
          delta: (text) => {
            state.text += text
            emit({ type: 'delta', text })
            flush()
          },
        },
      )
      flush(true)
      await flushing
      const stopped = result.aborted || (await this.store.stopRequested(turnId))
      const seen = await this.store.conversationSeen(turn.conversationId)
      const { answer, text } = await this.verifier.verify(result.text, { actor, seen, facts: state.facts })
      if (!stopped) {
        const support = await this.support.forChat(actor, answer, turnId).catch(() => null)
        if (support) this.support.applyToChat(answer, support)
      }
      const stats = answer.stats
      const verifiedRate = stats.total > 0 ? stats.verified / stats.total : null
      const finished = await this.store.finishTurn(turnId, stopped ? 'stopped' : 'completed', {
        answerText: text,
        answer: answer as unknown as object,
        technologyFacts: state.facts as unknown as object,
        provider: result.provider,
        model: result.model,
        fallbackUsed: result.fallbackUsed,
        limitReached: result.limitReached,
        verifiedRate,
        removedCitations: stats.removed,
      })
      if (!finished) return
      await this.record(stopped ? 'chat.stopped' : 'chat.answered', turn, {
        provider: result.provider,
        model: result.model,
        fallbackUsed: result.fallbackUsed,
        limitReached: result.limitReached,
        citations: stats,
        started,
        steps: state.steps,
      })
      const saved = await this.store.turn(turnId)
      if (saved) emit({ type: 'answer', turn: await this.queries.view(actor, saved, true) })
    } catch (error) {
      const failure =
        error instanceof ModelFailure ? error : new ModelFailure('provider_error', String(error))
      this.logger.warn(`채팅 ${turnId} 실패: ${failure.kind} ${failure.message}`)
      await flushing.catch(() => undefined)
      const moved = await this.store.finishTurn(turnId, 'failed', {
        failure: failure.kind,
        answerText: state.text,
        fallbackUsed: failure.fallbackUsed,
      })
      if (moved)
        await this.record('chat.failed', turn, {
          failure: failure.kind,
          fallbackUsed: failure.fallbackUsed,
          started,
          steps: state.steps,
        })
      emit({
        type: 'error',
        failure: failure.kind,
        message: ERROR_MESSAGE[failure.kind] ?? ERROR_MESSAGE['provider_error'] ?? '',
      })
    } finally {
      this.running.delete(turnId)
    }
  }

  /**
   * 007 조사 도구를 질문자 권한으로 감싼다: 부를 때 단계 알림·멈춤 확인, 끝나면 기록(seen)·단계 완료 알림.
   * 호출마다 도구를 새로 묶어 기록이 그 호출에만 붙게 한다(동시 호출에도 섞이지 않음).
   */
  private chatTools(
    actor: Subject,
    gate: TransferGate,
    turnId: string,
    state: { steps: number; facts: TechnologyFact[] },
    emit: ChatListener,
    abort: AbortController,
  ): AgentTool[] {
    const ctx: ToolContext = {
      actor,
      phase: 'research',
      target: {
        divisionCode: this.homeDivision(actor),
        projectId: null,
        projectKey: null,
        projectSystemIds: [],
      },
      gate,
    }
    const names = this.tools.research(ctx, () => Promise.resolve()).map((t) => t.name)
    return names.map((name) => {
      const template = this.tools.research(ctx, () => Promise.resolve()).find((t) => t.name === name)
      if (!template) throw new Error(`도구 없음: ${name}`)
      return {
        name,
        description: template.description,
        input: template.input,
        execute: async (input: unknown) => {
          if (abort.signal.aborted || (await this.store.stopRequested(turnId))) {
            abort.abort()
            return { error: '사용자가 멈췄습니다' }
          }
          state.steps += 1
          const seq = state.steps
          emit({
            type: 'step',
            step: {
              seq,
              tool: name,
              args: input,
              status: 'running',
              resultCount: null,
              citations: [],
              durationMs: null,
            },
          })
          const captured: { record: ToolCallRecord | null } = { record: null }
          const bound = this.tools
            .research(ctx, (call) => {
              captured.record = call
              return Promise.resolve()
            })
            .find((t) => t.name === name)
          try {
            const output = await bound?.execute(input)
            if (name === 'check_technologies')
              // 같은 기술을 다시 판정하면 마지막 판정만 남긴다
              for (const fact of factsOf(output)) {
                const at = state.facts.findIndex((f) => f.name === fact.name)
                if (at >= 0) state.facts[at] = fact
                else state.facts.push(fact)
              }
            return output
          } finally {
            const call: ToolCallRecord = captured.record ?? {
              tool: name,
              args: input,
              citations: [],
              excluded: 0,
              truncated: false,
              durationMs: 0,
              error: '실행되지 않음',
            }
            await this.store.addTurnToolCall(turnId, seq, call)
            emit({
              type: 'step',
              step: {
                seq,
                tool: name,
                args: input,
                status: call.error ? 'error' : 'done',
                resultCount: call.error ? null : call.citations.length,
                citations: call.citations,
                durationMs: call.durationMs,
              },
            })
          }
        },
      }
    })
  }

  /** 모델 입력(contracts/chat-agent.md 순서): 요약 → 최근 문답 → 맥락 + 질문 */
  private async messages(actor: Subject, turn: TurnRow, tools: AgentTool[]): Promise<ChatMessage[]> {
    const before = (await this.store.turns(turn.conversationId)).filter(
      (t) => t.seq < turn.seq && (t.status === 'completed' || t.status === 'stopped'),
    )
    const past: PastTurn[] = before.map((t) => ({
      question: redact(t.questionText).text,
      answer: t.answerText,
      citations: answerRefs(t.answer as StoredChatAnswer | null),
    }))
    const history = chatHistory(past)
    const messages: ChatMessage[] = []
    if (history.digest)
      messages.push({ role: 'user', text: `<history_digest>\n${history.digest}\n</history_digest>` })
    for (const t of history.recent) {
      messages.push({ role: 'user', text: `<question>\n${t.question}\n</question>` })
      messages.push({ role: 'assistant', text: t.answer || '(답 없음)' })
    }
    const blocks: string[] = []
    for (const chip of turn.context as unknown as ContextChip[]) {
      if (chip.transferBlocked) continue
      if (chip.draft) {
        const body = await this.contexts.draftText(actor, chip).catch(() => '')
        if (body)
          blocks.push(`<context kind="${chip.kind}" ref="${chip.ref}" draft="true">\n${body}\n</context>`)
        continue
      }
      if (!chip.tool) continue
      // 승인 맥락은 조회 도구로 읽어 단계로 보이고 seen에 넣는다(FR-013)
      const tool = tools.find((t) => t.name === chip.tool?.name)
      const output = await tool?.execute(chip.tool.input).catch(() => null)
      if (output)
        blocks.push(
          `<context kind="${chip.kind}" ref="${chip.ref}" draft="false">\n${JSON.stringify(output)}\n</context>`,
        )
    }
    messages.push({
      role: 'user',
      text: `${blocks.join('\n')}${blocks.length > 0 ? '\n' : ''}<question>\n${redact(turn.questionText).text}\n</question>`,
    })
    return messages
  }

  /** 기준선 판정의 기본 부문: 질문자가 한 부문에만 속하면 그 부문, 아니면 모델이 고르게 둔다(전사 공통) */
  private homeDivision(actor: Subject): string | null {
    const own = this.projects.readableDivisions(actor)?.filter((d) => d !== 'COMMON') ?? []
    return own.length === 1 ? (own[0] ?? null) : null
  }

  private fallback(settings: {
    fallbackProvider: ModelChoice['provider'] | null
    fallbackModel: string | null
  }): ModelChoice | null {
    return settings.fallbackProvider &&
      settings.fallbackModel &&
      this.model.configured(settings.fallbackProvider)
      ? { provider: settings.fallbackProvider, model: settings.fallbackModel }
      : null
  }

  private async record(
    action: string,
    turn: TurnRow,
    data: { started: number; steps: number } & Record<string, unknown>,
  ): Promise<void> {
    const { started, steps, ...rest } = data
    await this.audit.record({
      action,
      targetType: 'ai_chat_turn',
      targetId: turn.id,
      actorId: turn.ownerId,
      after: {
        conversationId: turn.conversationId,
        seq: turn.seq,
        context: (turn.context as unknown as ContextChip[]).map((c) => ({
          kind: c.kind,
          ref: c.ref,
          draft: c.draft,
        })),
        redactions: turn.redactions,
        toolCalls: steps,
        ms: Date.now() - started,
        ...rest,
      },
    })
  }
}

const answerRefs = (answer: StoredChatAnswer | null): string[] =>
  answer?.blocks.flatMap((b) => b.citations.flatMap((c) => (c.verdict !== 'removed' ? [c.ref] : []))) ?? []

function factsOf(output: unknown): TechnologyFact[] {
  const results = (output as { results?: unknown } | null)?.results
  if (!Array.isArray(results)) return []
  return results.flatMap((r: unknown) => {
    const row = r as { name?: unknown; verdict?: unknown; item?: unknown; successors?: unknown }
    if (typeof row.name !== 'string' || typeof row.verdict !== 'string') return []
    return [
      {
        name: row.name,
        verdict: row.verdict,
        item: typeof row.item === 'string' ? row.item : null,
        ...(Array.isArray(row.successors)
          ? { successors: row.successors.filter((s): s is string => typeof s === 'string') }
          : {}),
      },
    ]
  })
}
