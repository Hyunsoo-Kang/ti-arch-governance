import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ListArtifactsQuery } from '../../artifacts/index.js'
import { type RequirementContext, RequirementContextQuery } from '../../principles/index.js'
import { kstDayStart, quotaExceeded, quotaResetAt } from '../domain/quota.js'
import { redact } from '../domain/redaction.js'
import {
  cleanResponseDraft,
  isEmptyDraft,
  RESPONSE_DRAFT_DAILY_LIMIT,
  type ResponseDraft,
  responseDraftSubmission,
} from '../domain/response-draft.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { readSubmission } from './agent/read-submission.js'
import { ArtifactDigests } from './artifact-digest.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentTool,
  assertAiAvailable,
  ModelFailure,
  modelChoices,
} from './ports.js'
import { type RequirementResponseInput, renderResponses, responseInputOf } from './proposal-constraints.js'
import {
  RESPONSE_DRAFT_INSTRUCTIONS,
  RESPONSE_DRAFT_PROMPT_VERSION,
  RESPONSE_DRAFT_SUBMIT,
} from './response-draft-prompts.js'
import { submitTool } from './tools/tool-kit.js'
import { TransferPolicy } from './transfer-policy.js'

const TIMEOUT_MS = 90_000
/** 같은 고객사에서 일정·용어를 맞출 승인된 대응 전략 수 */
const EXAMPLES = 3
const AUDIT_ACTION = 'principle.response_drafted'

export interface ResponseDraftView extends ResponseDraft {
  model: string
  /** 같은 고객사 승인 대응 전략을 참고로 준 수 */
  examples: number
}

const lines = (label: string, items: readonly string[]) =>
  items.length > 0 ? [`${label}:`, ...items.map((i) => `- ${i}`)] : []

/** 모델에 줄 글. 사람이 쓴 대응 전략과 같은 고객사 예시를 붙인다 */
export function responseDraftInput(
  ctx: RequirementContext,
  examples: readonly RequirementResponseInput[],
): string {
  const current = ctx.response
  const hasCurrent =
    Boolean(current.goal) || current.strategies.length + current.tasks.length + current.risks.length > 0
  const parts = [
    [
      '<requirement>',
      `이름: ${ctx.name}`,
      `서술: ${ctx.statement || '(없음)'}`,
      ...lines('세부 요구사항', ctx.details),
      ...(ctx.source ? [`출처: ${ctx.source}`] : []),
      '</requirement>',
    ].join('\n'),
  ]
  if (hasCurrent)
    parts.push(
      renderResponses([{ requirementId: '현재', title: ctx.name, citation: ctx.citation, ...current }])
        .text.replace('<responses>', '<current>')
        .replace('</responses>', '</current>'),
    )
  const rendered = renderResponses(examples).text
  if (rendered)
    parts.push(rendered.replace('<responses>', '<examples>').replace('</responses>', '</examples>'))
  return parts.join('\n\n')
}

/**
 * 069 요구사항 원칙의 대응 전략 초안을 AI가 쓴다. 저장하지 않는다 — 화면이 미리보기로 보이고 사람이 골라 넣는다(평소 자동 저장).
 * 원칙 초안을 고칠 수 있는 사람만, 외부 전송이 막힌 부문은 안 된다. 보내는 글은 개인정보를 가린다. 부를 때마다 감사에 남긴다
 */
@Injectable()
export class ResponseDrafter {
  private readonly logger = new Logger('response-draft')

  constructor(
    @Inject(RequirementContextQuery) private readonly requirements: RequirementContextQuery,
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async draft(actor: Subject, code: string, versionNo: number): Promise<ResponseDraftView> {
    const settings = await this.settings.read()
    assertAiAvailable(settings, this.model)
    const ctx = await this.requirements.editable(actor, code, versionNo)
    if ((await this.transfer.load()).blocked(ctx.divisionCodes))
      throw new DomainError('ai-disabled', '이 부문은 AI 외부 전송이 꺼져 있음')
    await this.requireQuota(actor)

    const examples = await this.examples(actor, ctx)
    const masked = redact(responseDraftInput(ctx, examples))
    let result
    try {
      result = await this.model.run({
        instructions: RESPONSE_DRAFT_INSTRUCTIONS,
        parts: [{ type: 'text', text: masked.text }],
        tools: [
          submitTool(
            RESPONSE_DRAFT_SUBMIT,
            '대응 전략 초안을 낸다(한 번)',
            responseDraftSubmission,
          ) as AgentTool,
        ],
        submitTool: RESPONSE_DRAFT_SUBMIT,
        maxToolCalls: 1,
        timeoutMs: TIMEOUT_MS,
        ...modelChoices(settings, this.model),
      })
    } catch (error) {
      this.logger.warn(`${code}@v${versionNo} 대응 전략 초안 실패: ${ModelFailure.of(error).message}`)
      throw new DomainError('ai-unavailable', '지금은 AI 초안을 쓸 수 없음')
    }
    let draft: ResponseDraft
    try {
      draft = cleanResponseDraft(
        readSubmission(responseDraftSubmission, result.submitted, {
          logger: this.logger,
          requestId: `${code}@v${versionNo}`,
          what: '대응 전략 초안',
          fallbackUsed: result.fallbackUsed,
        }),
      )
    } catch {
      throw new DomainError('ai-unavailable', 'AI 초안을 읽지 못함')
    }
    if (isEmptyDraft(draft)) throw new DomainError('ai-unavailable', 'AI가 초안을 내지 않음')

    await this.audit.record({
      action: AUDIT_ACTION,
      targetType: 'artifact',
      targetId: code,
      after: {
        citation: ctx.citation,
        provider: result.provider,
        model: result.model,
        fallbackUsed: result.fallbackUsed,
        promptVersion: RESPONSE_DRAFT_PROMPT_VERSION,
        examples: examples.map((e) => e.citation),
        redactions: masked.redactions,
        counts: {
          strategies: draft.strategies.length,
          tasks: draft.tasks.length,
          risks: draft.risks.length,
        },
      },
    })
    return { ...draft, model: result.model, examples: examples.length }
  }

  private async requireQuota(actor: Subject): Promise<void> {
    const now = new Date()
    const used = await this.db.client.auditEntry.count({
      where: { action: AUDIT_ACTION, actorId: actor.userId, occurredAt: { gte: kstDayStart(now) } },
    })
    if (quotaExceeded(used, RESPONSE_DRAFT_DAILY_LIMIT))
      throw new DomainError('ai-quota-exceeded', '하루 AI 초안 한도 초과', {
        data: { resetsAt: quotaResetAt(now).toISOString(), dailyLimit: RESPONSE_DRAFT_DAILY_LIMIT },
      })
  }

  /** 같은 고객사의 다른 요구사항 원칙 중 승인된 대응 전략(요청자가 볼 수 있는 것) */
  private async examples(actor: Subject, ctx: RequirementContext): Promise<RequirementResponseInput[]> {
    const clientId = ctx.clientIds[0]
    if (!clientId) return []
    const page = await this.list.execute(actor, {
      type: 'PRN',
      clientId,
      includeDeprecated: false,
      limit: 50,
    })
    const out: RequirementResponseInput[] = []
    for (const item of page.items) {
      if (out.length >= EXAMPLES) break
      if (item.code === ctx.code || item.approvedVersionNo === null) continue
      const citation = `${item.code}@v${item.approvedVersionNo}`
      const digest = await this.digests.digest(actor, citation)
      const input = digest ? responseInputOf(digest, { citation, title: item.title, tier: 'client' }) : null
      if (input) out.push(input)
    }
    return out
  }
}
