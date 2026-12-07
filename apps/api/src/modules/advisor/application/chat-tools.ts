import { toolInputOf } from '../domain/tool-input.js'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { ProjectService } from '../../taxonomy/index.js'
import { ChatStore } from '../infrastructure/chat.store.js'
import { AdvisorTools } from './advisor-tools.js'
import type { ChatStepView } from './chat.queries.js'
import type { TechnologyFact } from './chat-verifier.js'
import type { AgentTool } from './ports.js'
import type { ToolCallRecord, ToolContext } from './tools/tool-kit.js'
import { CHECK_TECHNOLOGIES } from './tools/tool-names.js'
import type { TransferGate } from './transfer-policy.js'

const COMMON_DIVISION = 'COMMON'

export interface ChatToolState {
  steps: number
  facts: TechnologyFact[]
}

export interface ChatToolHooks {
  turnId: string
  state: ChatToolState
  abort: AbortController
  onStep: (step: ChatStepView) => void
}

const notRun = (tool: string, args: unknown): ToolCallRecord => ({
  tool,
  args,
  citations: [],
  excluded: 0,
  truncated: false,
  durationMs: 0,
  error: '실행되지 않음',
})

const finishedStep = (seq: number, call: ToolCallRecord): ChatStepView => ({
  seq,
  tool: call.tool,
  args: call.args,
  input: toolInputOf(call.args),
  status: call.error ? 'error' : 'done',
  resultCount: call.error ? null : call.citations.length,
  citations: call.citations,
  durationMs: call.durationMs,
})

/**
 * 007 조사 도구를 질문자 권한으로 감싼다: 부를 때 단계 알림·멈춤 확인, 끝나면 기록(seen)·단계 완료 알림.
 * 호출마다 도구를 새로 묶어 기록이 그 호출에만 붙게 한다(동시 호출에도 섞이지 않음).
 */
@Injectable()
export class ChatTools {
  constructor(
    @Inject(AdvisorTools) private readonly tools: AdvisorTools,
    @Inject(ChatStore) private readonly store: ChatStore,
    @Inject(ProjectService) private readonly projects: ProjectService,
  ) {}

  forTurn(actor: Subject, gate: TransferGate, hooks: ChatToolHooks): AgentTool[] {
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
    return this.tools
      .research(ctx, () => Promise.resolve())
      .map(({ name, description, input }) => ({
        name,
        description,
        input,
        execute: (args: unknown) => this.execute(ctx, name, args, hooks),
      }))
  }

  private async execute(
    ctx: ToolContext,
    name: string,
    args: unknown,
    hooks: ChatToolHooks,
  ): Promise<unknown> {
    const { turnId, state, abort, onStep } = hooks
    if (abort.signal.aborted || (await this.store.stopRequested(turnId))) {
      abort.abort()
      return { error: '사용자가 멈췄습니다' }
    }
    state.steps += 1
    const seq = state.steps
    onStep({
      seq,
      tool: name,
      args,
      input: toolInputOf(args),
      status: 'running',
      resultCount: null,
      citations: [],
      durationMs: null,
    })
    const captured: { record: ToolCallRecord | null } = { record: null }
    const bound = this.tools
      .research(ctx, (call) => {
        captured.record = call
        return Promise.resolve()
      })
      .find((t) => t.name === name)
    try {
      const output = await bound?.execute(args)
      if (name === CHECK_TECHNOLOGIES) mergeFacts(state.facts, factsOf(output))
      return output
    } finally {
      const call = captured.record ?? notRun(name, args)
      await this.store.addToolCall(turnId, seq, call)
      onStep(finishedStep(seq, { ...call, tool: name, args }))
    }
  }

  /** 기준선 판정의 기본 부문: 질문자가 한 부문에만 속하면 그 부문, 아니면 모델이 고르게 둔다(전사 공통) */
  private homeDivision(actor: Subject): string | null {
    const own = this.projects.readableDivisions(actor)?.filter((d) => d !== COMMON_DIVISION) ?? []
    return own.length === 1 ? (own[0] ?? null) : null
  }
}

/** 같은 기술을 다시 판정하면 마지막 판정만 남긴다 */
function mergeFacts(facts: TechnologyFact[], next: readonly TechnologyFact[]): void {
  for (const fact of next) {
    const at = facts.findIndex((f) => f.name === fact.name)
    if (at >= 0) facts[at] = fact
    else facts.push(fact)
  }
}

function factsOf(output: unknown): TechnologyFact[] {
  const results = (output as { results?: unknown } | null)?.results
  if (!Array.isArray(results)) return []
  return results.flatMap((r: unknown) => {
    const row = r as {
      name?: unknown
      verdict?: unknown
      item?: unknown
      successors?: unknown
      versionUnclear?: unknown
    }
    if (typeof row.name !== 'string' || typeof row.verdict !== 'string') return []
    // 버전을 모르는 판정은 그 기술의 모든 언급에 붙이면 틀린다
    if (row.versionUnclear === true) return []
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
