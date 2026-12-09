import { Inject, Injectable, Logger } from '@nestjs/common'
import { z } from 'zod'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { adviceStage, type Stage, type StoredAdvice } from '../domain/advice.js'
import type { Provider } from '../domain/provider.js'
import { CATALOG_ID, CATALOG_VERSION, LIMITS } from '../domain/surface/catalog.js'
import { type Dropped, sanitizeLayout } from '../domain/surface/sanitize.js'
import { surfaceData } from '../domain/surface/view.js'
import { AdviceStore, type StoredFallbackReason } from '../infrastructure/advice.store.js'
import type { RequestRecord } from '../domain/request-record.js'
import { withDeadline } from './deadline.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentRunResult,
  type AgentTool,
  type ModelChoice,
  ModelFailure,
} from './ports.js'
import { LAYOUT_INSTRUCTIONS, LAYOUT_PROMPT_VERSION } from './prompts.js'
import { LAYOUT_LIMITS } from './run-limits.js'
import { submitTool } from './tools/tool-kit.js'
import { SUBMIT_TOOLS } from './tools/tool-names.js'

/** 제출은 느슨하게 받는다(엄격한 검사는 sanitizeLayout). 속성 하나 틀려 전체를 잃지 않게 */
export const submitLayoutInput = z.object({
  components: z
    .array(
      z.looseObject({
        id: z.string().describe('영문으로 시작하는 id. 하나는 "root"'),
        component: z.string().describe('거버넌스 카탈로그 컴포넌트 이름'),
      }),
    )
    .max(LIMITS.components)
    .describe('A2UI v1.0 인접 목록'),
})

type LayoutChoice = { enabled: boolean; primary: ModelChoice; fallback: ModelChoice | null }
type CitationStats = { total: number; verified: number; removed: number }

interface LayoutOutcome {
  components: unknown[]
  dropped: Dropped
  reason: StoredFallbackReason | null
  provider: Provider | null
  model: string | null
}

const NO_MODEL = { provider: null, model: null } as const

const failureReason = (error: unknown): StoredFallbackReason => {
  if (!(error instanceof ModelFailure)) return 'provider_error'
  return error.kind === 'invalid_output' ? 'invalid' : error.kind
}

/**
 * 권고 결과 화면 배치(009 FR-009~FR-011): 검증이 끝난 권고로 배치 호출 한 번 → 검사 → 저장 → 감사.
 * 실패해도 던지지 않는다(배치 실패가 권고 실패가 되지 않게). 실패·끔이면 기본 배치(fallback)를 기록한다.
 */
@Injectable()
export class LayoutRunner {
  private readonly logger = new Logger('advisor')

  constructor(
    @Inject(AdviceStore) private readonly store: AdviceStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async run(
    request: RequestRecord,
    advice: StoredAdvice,
    stats: CitationStats,
    choice: LayoutChoice,
  ): Promise<void> {
    const started = Date.now()
    const outcome = await this.layout(request, advice, stats, choice)
    const components = outcome.reason ? [] : outcome.components
    try {
      await this.save(request, { ...outcome, components }, Date.now() - started)
    } catch (error) {
      // 권고는 이미 완료됐다: 배치 저장 실패는 화면이 기본 배치로 보일 뿐이라 권고 실패로 올리지 않는다
      this.logger.warn(`AI 배치 ${request.id} 저장 실패: ${String(error)}`)
    }
  }

  private async layout(
    request: RequestRecord,
    advice: StoredAdvice,
    stats: CitationStats,
    choice: LayoutChoice,
  ): Promise<LayoutOutcome> {
    const empty = { components: [], dropped: {}, ...NO_MODEL }
    if (!choice.enabled) return { ...empty, reason: 'disabled' }
    try {
      const result = await this.call(request, advice, choice)
      const meta = {
        provider: result.provider,
        model: result.model.slice(0, 80),
      }
      const parsed = submitLayoutInput.safeParse(result.submitted)
      if (!parsed.success) return { ...empty, ...meta, reason: 'invalid' }
      const sanitized = sanitizeLayout(parsed.data.components, surfaceData(advice, stats))
      return {
        ...meta,
        components: sanitized.components,
        dropped: sanitized.dropped,
        reason: sanitized.fallback,
      }
    } catch (error) {
      const reason = failureReason(error)
      this.logger.warn(`AI 배치 ${request.id} 실패: ${reason} ${String(error)}`)
      return { ...empty, reason }
    }
  }

  private save(request: RequestRecord, outcome: LayoutOutcome, ms: number): Promise<void> {
    return this.db.transaction(async () => {
      await this.store.saveSurface({
        requestId: request.id,
        catalogId: CATALOG_ID,
        catalogVersion: CATALOG_VERSION,
        components: outcome.components,
        fallbackReason: outcome.reason,
        dropped: outcome.dropped,
        layoutMs: ms,
        provider: outcome.provider,
        model: outcome.model,
        promptVersion: LAYOUT_PROMPT_VERSION,
      })
      // 화면 글은 감사에 넣지 않는다(FR-018)
      await this.audit.record({
        action: 'advisor.layout',
        targetType: 'ai_request',
        targetId: request.id,
        actorId: request.requesterId,
        after: {
          catalogVersion: CATALOG_VERSION,
          componentCount: outcome.components.length,
          dropped: outcome.dropped,
          fallback: outcome.reason !== null,
          fallbackReason: outcome.reason,
          ms,
        },
      })
    })
  }

  private call(
    request: RequestRecord,
    advice: StoredAdvice,
    choice: { primary: ModelChoice; fallback: ModelChoice | null },
  ): Promise<AgentRunResult> {
    const tool = submitTool(
      SUBMIT_TOOLS.layout,
      '결과 화면 배치를 낸다(한 번)',
      submitLayoutInput,
    ) as AgentTool
    const run = this.model.run({
      instructions: LAYOUT_INSTRUCTIONS,
      parts: [
        { type: 'text', text: layoutInput(request.requirementText, advice, adviceStage(request.stage)) },
      ],
      tools: [tool],
      submitTool: SUBMIT_TOOLS.layout,
      maxToolCalls: LAYOUT_LIMITS.maxToolCalls,
      timeoutMs: LAYOUT_LIMITS.timeoutMs,
      primary: choice.primary,
      fallback: choice.fallback,
    })
    return withDeadline(run, LAYOUT_LIMITS.timeoutMs, () => {
      throw new ModelFailure('timeout', '배치 시간 초과')
    })
  }
}

/** 배치 입력: 가린 요구사항 앞부분 + 검증된 주장 요약(새 거버넌스 데이터를 보내지 않는다, FR-009) */
export function layoutInput(requirement: string, advice: StoredAdvice, stage: Stage = 'rfp'): string {
  const data = surfaceData(advice, { total: 0, verified: 0, removed: 0 })
  const claims = Object.values(data.claims).map((c) => ({
    key: c.key,
    section: c.section,
    statement: c.statement.slice(0, LAYOUT_LIMITS.statementChars),
    ...(c.stance ? { stance: c.stance } : {}),
    ...(c.baselineVerdict ? { verdict: c.baselineVerdict.status } : {}),
    grounded: c.grounded,
    ...(c.tier ? { tier: c.tier } : {}),
    citations: c.citations.filter((x) => x.verdict !== 'removed').length,
  }))
  return `<stage>${stage}</stage>\n<coverage>${advice.coverage?.level ?? 'none'}</coverage>\n<requirement_digest>\n${requirement.slice(0, LAYOUT_LIMITS.requirementChars)}\n</requirement_digest>\n<claims>\n${JSON.stringify(claims)}\n</claims>`
}
