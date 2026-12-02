import { Inject, Injectable, Logger } from '@nestjs/common'
import { z } from 'zod'
import { AuditRecorder } from '../../audit/index.js'
import { type StoredAdvice } from '../domain/advice.js'
import { CATALOG_ID, CATALOG_VERSION } from '../domain/surface/catalog.js'
import { type Dropped, sanitizeLayout } from '../domain/surface/sanitize.js'
import { surfaceData } from '../domain/surface/view.js'
import { AdvisorStore, type RequestRow } from '../infrastructure/advisor.store.js'
import { ADVISOR_MODEL, type AdvisorModel, type AgentTool, type ModelChoice, ModelFailure } from './ports.js'
import { LAYOUT_INSTRUCTIONS, LAYOUT_PROMPT_VERSION } from './prompts.js'
import { submitTool } from './tools/tool-kit.js'

/** 배치 호출 한도(research R3, SC-004) */
export const LAYOUT_LIMITS = { timeoutMs: 20_000, requirementChars: 1_000, statementChars: 80 } as const

type StoredReason = 'disabled' | 'empty' | 'invalid' | 'timeout' | 'provider_error'

/** 제출은 느슨하게 받는다(엄격한 검사는 sanitizeLayout). 속성 하나 틀려 전체를 잃지 않게 */
export const submitLayoutInput = z.object({
  components: z
    .array(
      z.looseObject({
        id: z.string().describe('영문으로 시작하는 id. 하나는 "root"'),
        component: z.string().describe('거버넌스 카탈로그 컴포넌트 이름'),
      }),
    )
    .max(200)
    .describe('A2UI v1.0 인접 목록'),
})

/**
 * 권고 결과 화면 배치(009 FR-009~FR-011): 검증이 끝난 권고로 배치 호출 한 번 → 검사 → 저장 → 감사.
 * 실패해도 던지지 않는다(배치 실패가 권고 실패가 되지 않게). 실패·끔이면 기본 배치(fallback)를 기록한다.
 */
@Injectable()
export class LayoutRunner {
  private readonly logger = new Logger('advisor')

  constructor(
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async run(
    request: RequestRow,
    advice: StoredAdvice,
    stats: { total: number; verified: number; removed: number },
    choice: { enabled: boolean; primary: ModelChoice; fallback: ModelChoice | null },
  ): Promise<void> {
    const started = Date.now()
    let components: unknown[] = []
    let dropped: Dropped = {}
    let reason: StoredReason | null
    let meta: { provider: 'anthropic' | 'google' | null; model: string | null } = {
      provider: null,
      model: null,
    }
    try {
      if (!choice.enabled) reason = 'disabled'
      else {
        const data = surfaceData(advice, stats)
        const result = await this.call(request, advice, choice)
        meta = {
          provider: result.provider === 'anthropic' || result.provider === 'google' ? result.provider : null,
          model: result.model.slice(0, 80),
        }
        const parsed = submitLayoutInput.safeParse(result.submitted)
        if (!parsed.success) reason = 'invalid'
        else {
          const sanitized = sanitizeLayout(parsed.data.components, data)
          dropped = sanitized.dropped
          components = sanitized.components
          reason = sanitized.fallback
        }
      }
    } catch (error) {
      reason =
        error instanceof ModelFailure
          ? error.kind === 'invalid_output'
            ? 'invalid'
            : error.kind
          : 'provider_error'
      this.logger.warn(`AI 배치 ${request.id} 실패: ${reason} ${String(error)}`)
    }
    if (reason) components = []
    const ms = Date.now() - started
    try {
      await this.store.saveSurface({
        requestId: request.id,
        catalogId: CATALOG_ID,
        catalogVersion: CATALOG_VERSION,
        components,
        fallbackReason: reason,
        dropped,
        layoutMs: ms,
        ...meta,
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
          componentCount: components.length,
          dropped,
          fallback: reason !== null,
          fallbackReason: reason,
          ms,
        },
      })
    } catch (error) {
      this.logger.warn(`AI 배치 ${request.id} 저장 실패: ${String(error)}`)
    }
  }

  /** 배치 호출. 대체 제공자를 포함해 전체가 20초를 넘지 않게 한다 */
  private async call(
    request: RequestRow,
    advice: StoredAdvice,
    choice: { primary: ModelChoice; fallback: ModelChoice | null },
  ) {
    const tool = submitTool('submit_layout', '결과 화면 배치를 낸다(한 번)', submitLayoutInput) as AgentTool
    let timer: NodeJS.Timeout | undefined
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new ModelFailure('timeout', '배치 시간 초과')), LAYOUT_LIMITS.timeoutMs)
    })
    try {
      return await Promise.race([
        this.model.run({
          instructions: LAYOUT_INSTRUCTIONS,
          parts: [{ type: 'text', text: layoutInput(request.requirementText, advice) }],
          tools: [tool],
          submitTool: 'submit_layout',
          maxToolCalls: 1,
          timeoutMs: LAYOUT_LIMITS.timeoutMs,
          primary: choice.primary,
          fallback: choice.fallback,
        }),
        deadline,
      ])
    } finally {
      clearTimeout(timer)
    }
  }
}

/** 배치 입력: 가린 요구사항 앞부분 + 검증된 주장 요약(새 거버넌스 데이터를 보내지 않는다, FR-009) */
export function layoutInput(requirement: string, advice: StoredAdvice): string {
  const data = surfaceData(advice, { total: 0, verified: 0, removed: 0 })
  const claims = Object.values(data.claims).map((c) => ({
    key: c.key,
    section: c.section,
    statement: c.statement.slice(0, LAYOUT_LIMITS.statementChars),
    ...(c.stance ? { stance: c.stance } : {}),
    ...(c.baselineVerdict ? { verdict: c.baselineVerdict.status } : {}),
    grounded: c.grounded,
    citations: c.citations.filter((x) => x.verdict !== 'removed').length,
  }))
  return `<requirement_digest>\n${requirement.slice(0, LAYOUT_LIMITS.requirementChars)}\n</requirement_digest>\n<claims>\n${JSON.stringify(claims)}\n</claims>`
}
