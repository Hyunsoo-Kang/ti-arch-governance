import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { AuditRecorder } from '../../audit/index.js'
import { ProjectService } from '../../taxonomy/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { adviceSubmission, citationStats, skeletonOf } from '../domain/advice.js'
import { REQUIREMENT_MAX } from '../domain/request.js'
import { AdvisorStore, type RequestRow, type Settings } from '../infrastructure/advisor.store.js'
import { AdvisorTools } from './advisor-tools.js'
import { type ArtifactDigest, ArtifactDigests } from './artifact-digest.js'
import { DraftCheck } from './draft-check.js'
import { findingsSubmission } from '../domain/findings.js'
import { AttachmentsService } from './attachments.service.js'
import { CitationVerifier } from './citation-verifier.js'
import { ClaimSupportJudge } from './claim-support.js'
import { judgedAreas, ScopeJudge } from './scope-judge.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentPart,
  type AgentTool,
  type ModelChoice,
  ModelFailure,
} from './ports.js'
import { LayoutRunner } from './layout-runner.js'
import { ADVICE_INSTRUCTIONS, DRAFT_CHECK_INSTRUCTIONS, SCOPING_INSTRUCTIONS } from './prompts.js'
import { RequestNotifier } from './request-notifier.js'
import { TechnologyReview } from './technology-review.js'
import type { ToolContext } from './tools/tool-kit.js'
import { proposeScopeInput } from './tools/scope-tools.js'
import { TransferPolicy, type TransferGate } from './transfer-policy.js'

/** 에이전트 한도(research R2) */
export const AGENT_LIMITS = {
  maxToolCalls: 30,
  timeoutMs: 120_000,
  scopingToolCalls: 8,
  draftToolCalls: 15,
} as const

/**
 * 요청 하나를 끝까지 돌린다(research R2·R3): 범위 확인 → (사람 확인) → 조사 → 인용 검증 → 저장.
 * 실패는 요청을 failed로 남기고 다시 던지지 않는다(백그라운드 실행).
 */
@Injectable()
export class AgentRunner {
  private readonly logger = new Logger('advisor')

  constructor(
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AdvisorTools) private readonly tools: AdvisorTools,
    @Inject(CitationVerifier) private readonly verifier: CitationVerifier,
    @Inject(TechnologyReview) private readonly technology: TechnologyReview,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(RequestNotifier) private readonly notifier: RequestNotifier,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(DraftCheck) private readonly drafts: DraftCheck,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(LayoutRunner) private readonly layout: LayoutRunner,
    @Inject(ClaimSupportJudge) private readonly support: ClaimSupportJudge,
    @Inject(ScopeJudge) private readonly scopeJudge: ScopeJudge,
  ) {}

  async run(requestId: string): Promise<void> {
    const request = await this.store.get(requestId)
    if (!request) return
    const started = Date.now()
    try {
      const actor = await this.subjects.load(request.requesterId)
      if (!actor?.active) throw new ModelFailure('provider_error', '요청자를 읽을 수 없음')
      const settings = await this.store.settings()
      const gate = await this.transfer.load()
      if (request.kind === 'advice' && !request.division)
        await this.scope(request, actor, settings, gate, started)
      else if (request.kind === 'advice') await this.research(request, actor, settings, gate, started)
      else await this.checkDraft(request, actor, settings, gate, started)
    } catch (error) {
      const failure =
        error instanceof ModelFailure ? error : new ModelFailure('provider_error', String(error))
      this.logger.warn(`AI 요청 ${requestId} 실패: ${failure.kind} ${failure.message}`)
      const moved = await this.store.fail(requestId, failure.kind, { fallbackUsed: failure.fallbackUsed })
      if (!moved) return
      await this.audit.record({
        action: 'advisor.failed',
        targetType: 'ai_request',
        targetId: requestId,
        actorId: request.requesterId,
        after: {
          failure: failure.kind,
          toolCalls: await this.store.toolCallCount(requestId),
          ms: Date.now() - started,
        },
      })
      await this.notifier.completed(requestId, request.requesterId, false)
    }
  }

  private async scope(
    request: RequestRow,
    actor: Subject,
    settings: Settings,
    gate: TransferGate,
    started: number,
  ): Promise<void> {
    if (!(await this.store.move(request.id, ['queued'], 'scoping'))) return
    const ctx: ToolContext = {
      actor,
      phase: 'scoping',
      target: { divisionCode: null, projectId: null, projectKey: null, projectSystemIds: [] },
      gate,
    }
    const result = await this.model.run({
      instructions: SCOPING_INSTRUCTIONS,
      parts: [...(await this.parts(request)), ...(await this.attachments.parts(request.id)).parts],
      tools: [...this.tools.scoping(ctx, this.recorder(request.id, 'scoping'))],
      submitTool: 'propose_scope',
      maxToolCalls: AGENT_LIMITS.scopingToolCalls,
      timeoutMs: AGENT_LIMITS.timeoutMs,
      ...this.choices(settings),
    })
    const parsed = proposeScopeInput.safeParse(result.submitted)
    if (!parsed.success)
      throw new ModelFailure('invalid_output', '범위 제안 형식이 맞지 않음', result.fallbackUsed)
    const readable = this.projects.readableDivisions(actor)
    const division =
      readable === null || readable.includes(parsed.data.divisionCode) ? parsed.data.divisionCode : null
    const project =
      division && parsed.data.projectCode
        ? await this.projects.findByKey(actor, division, parsed.data.projectCode)
        : null
    const proposal = {
      divisionCode: division ?? readable?.find((d) => d !== 'COMMON') ?? 'COMMON',
      projectCode: project?.status === 'active' ? project.code : null,
      newProjectName: project ? null : (parsed.data.newProjectName ?? null),
    }
    // 범위 신뢰도(011 US2): 실패하면 판정 없이 기존 확인 흐름
    const judgment = await this.scopeJudge.judge(actor, request, proposal).catch(() => null)
    await this.store.propose(request.id, {
      ...proposal,
      reason: parsed.data.reason,
      ...(judgment ? { judgment } : {}),
    })
    if (judgment && request.areas.length === 0) await this.store.setAreas(request.id, judgedAreas(judgment))
    const meta = { provider: result.provider, model: result.model, fallbackUsed: result.fallbackUsed }
    if (judgment?.autoConfirmed) {
      const divisionId = await this.store.divisionId(proposal.divisionCode)
      if (divisionId) {
        await this.store.setScope(request.id, {
          divisionId,
          projectId: proposal.projectCode && project ? project.id : null,
          systemId: request.systemId,
        })
        if (!(await this.store.move(request.id, ['scoping'], 'researching', meta))) return
        await this.audit.record({
          action: 'advisor.scope_auto_confirmed',
          targetType: 'ai_request',
          targetId: request.id,
          actorId: request.requesterId,
          after: {
            division: proposal.divisionCode,
            project: proposal.projectCode,
            confidence: judgment.confidence,
            model: judgment.model,
          },
        })
        const scoped = await this.store.get(request.id)
        if (scoped) await this.research(scoped, actor, settings, gate, started)
        return
      }
    }
    if (await this.store.move(request.id, ['scoping'], 'awaiting_scope', meta))
      await this.notifier.scopeNeeded(request.id, request.requesterId)
  }

  private async research(
    request: RequestRow,
    actor: Subject,
    settings: Settings,
    gate: TransferGate,
    started: number,
  ): Promise<void> {
    if (
      !(await this.store.move(request.id, ['queued', 'researching'], 'researching', {
        groundsAsOf: new Date(),
        startedAt: new Date(),
      }))
    )
      return
    const divisionCode = request.division?.code ?? 'COMMON'
    const projectKey = request.project ? `${request.project.division.code}/${request.project.code}` : null
    const ctx: ToolContext = {
      actor,
      phase: 'research',
      target: {
        divisionCode,
        projectId: projectKey,
        projectKey,
        projectSystemIds: request.projectId ? await this.store.projectSystems(request.projectId) : [],
      },
      gate,
    }
    const tools: AgentTool[] = [
      ...this.tools.research(ctx, this.recorder(request.id, 'research')),
      this.tools.submitAdvice(),
    ]
    const files = await this.attachments.parts(request.id)
    const result = await this.model.run({
      instructions: ADVICE_INSTRUCTIONS,
      parts: [...(await this.parts(request)), ...files.parts],
      tools,
      submitTool: 'submit_advice',
      maxToolCalls: AGENT_LIMITS.maxToolCalls,
      timeoutMs: AGENT_LIMITS.timeoutMs,
      ...this.choices(settings),
    })
    const parsed = adviceSubmission.safeParse(result.submitted)
    if (!parsed.success)
      throw new ModelFailure('invalid_output', '권고 형식이 맞지 않음', result.fallbackUsed)
    const meta = {
      provider: result.provider,
      model: result.model,
      fallbackUsed: result.fallbackUsed,
      limitReached: result.limitReached,
    }
    if (!(await this.store.move(request.id, ['researching'], 'verifying', meta))) return
    const advice = skeletonOf(parsed.data)
    const seen = await this.store.seen(request.id)
    await this.technology.apply(advice, { divisionCode, requirement: request.requirementText, seen })
    await this.verifier.verify(advice, { actor, seen, attachments: files.pages })
    const stats = citationStats(advice)
    await this.store.saveAdvice(request.id, advice, stats)
    // 완료 전에 배치를 저장한다: 완료된 권고가 잠깐 기본 배치로 보였다 바뀌지 않게(FR-010). 실패해도 던지지 않고 20초 안.
    // 인용 뒷받침 판정(011 US1)은 배치와 나란히 돌린다(판정 값은 조회 때 화면 데이터로 들어가 배치와 무관)
    const [, support] = await Promise.all([
      this.layout.run(request, advice, stats, {
        enabled: settings.layoutEnabled,
        ...this.choices(settings),
      }),
      this.support
        .forAdvice(actor, advice, { requestId: request.id, divisionId: request.divisionId })
        .catch(() => null),
    ])
    if (support) {
      this.support.applyToAdvice(advice, support)
      await this.store.saveAdvice(request.id, advice, stats)
    }
    if (!(await this.store.move(request.id, ['verifying'], 'completed', { finishedAt: new Date() }))) return
    await this.audit.record({
      action: 'advisor.completed',
      targetType: 'ai_request',
      targetId: request.id,
      actorId: request.requesterId,
      after: {
        ...meta,
        toolCalls: await this.store.toolCallCount(request.id),
        citations: stats,
        ms: Date.now() - started,
      },
    })
    await this.notifier.completed(request.id, request.requesterId, true)
  }

  /** 초안 점검(US4): 초안·시스템 사실을 데이터 블록으로 주고 지적을 받는다 */
  private async checkDraft(
    request: RequestRow,
    actor: Subject,
    settings: Settings,
    gate: TransferGate,
    started: number,
  ): Promise<void> {
    if (!request.targetVersion) throw new ModelFailure('invalid_output', '점검 대상 없음')
    if (
      !(await this.store.move(request.id, ['queued'], 'researching', {
        groundsAsOf: new Date(),
        startedAt: new Date(),
      }))
    )
      return
    const target = await this.drafts.target(
      actor,
      `${request.targetVersion.artifact.code}@v${request.targetVersion.versionNo}`,
    )
    const { draft, facts } = await this.drafts.material(actor, target)
    const ctx: ToolContext = {
      actor,
      phase: 'research',
      target: {
        divisionCode: target.divisionCodes[0] ?? null,
        projectId: null,
        projectKey: null,
        projectSystemIds: [],
      },
      gate,
    }
    const result = await this.model.run({
      instructions: DRAFT_CHECK_INSTRUCTIONS,
      parts: [
        {
          type: 'text',
          text: `<draft>\n${draft}\n</draft>\n<system_facts>\n${JSON.stringify({ baselineConflicts: facts })}\n</system_facts>`,
        },
      ],
      tools: [
        ...this.tools.research(ctx, this.recorder(request.id, 'research')),
        this.tools.submitFindings(),
      ],
      submitTool: 'submit_findings',
      maxToolCalls: AGENT_LIMITS.draftToolCalls,
      timeoutMs: AGENT_LIMITS.timeoutMs,
      ...this.choices(settings),
    })
    const parsed = findingsSubmission.safeParse(result.submitted)
    if (!parsed.success)
      throw new ModelFailure('invalid_output', '지적 형식이 맞지 않음', result.fallbackUsed)
    const meta = {
      provider: result.provider,
      model: result.model,
      fallbackUsed: result.fallbackUsed,
      limitReached: result.limitReached,
    }
    if (!(await this.store.move(request.id, ['researching'], 'verifying', meta))) return
    const seen = await this.store.seen(request.id)
    const cache = new Map<string, Promise<ArtifactDigest | null>>()
    const load = (base: string) => {
      let found = cache.get(base)
      if (!found) {
        found = this.digests.digest(actor, base)
        cache.set(base, found)
      }
      return found
    }
    const count = await this.drafts.save(request.id, target.type, facts, parsed.data, seen, load)
    if (!(await this.store.move(request.id, ['verifying'], 'completed', { finishedAt: new Date() }))) return
    await this.audit.record({
      action: 'advisor.completed',
      targetType: 'ai_request',
      targetId: request.id,
      actorId: request.requesterId,
      after: {
        ...meta,
        kind: 'draft_check',
        findings: count,
        toolCalls: await this.store.toolCallCount(request.id),
        ms: Date.now() - started,
      },
    })
    await this.notifier.completed(request.id, request.requesterId, true)
  }

  /** 요구사항·범위를 데이터 블록으로(research R13) */
  private async parts(request: RequestRow): Promise<AgentPart[]> {
    const scope = [
      request.division ? `부문: ${request.division.name}(${request.division.code})` : '부문: 미정',
      request.project
        ? `프로젝트: ${request.project.name}(${request.project.division.code}/${request.project.code})`
        : null,
      request.system ? `시스템: ${request.system.name}` : null,
      request.areas.length > 0 ? `관심 영역: ${request.areas.join(', ')}` : null,
    ].filter(Boolean)
    const files = await this.attachments.forRequest(request.id)
    const list = files.map(
      (f) => `- ${f.id} "${f.fileName}"(${f.mediaType}${f.pageCount ? `, ${f.pageCount}쪽` : ''})`,
    )
    return [
      {
        type: 'text',
        text: `${list.length > 0 ? `<attachments>\n${list.join('\n')}\n</attachments>\n` : ''}<scope>\n${scope.join('\n')}\n</scope>\n<requirement>\n${request.requirementText.slice(0, REQUIREMENT_MAX)}\n</requirement>`,
      },
    ]
  }

  private choices(settings: Settings): { primary: ModelChoice; fallback: ModelChoice | null } {
    return {
      primary: { provider: settings.primaryProvider, model: settings.primaryModel },
      fallback:
        settings.fallbackProvider &&
        settings.fallbackModel &&
        this.model.configured(settings.fallbackProvider)
          ? { provider: settings.fallbackProvider, model: settings.fallbackModel }
          : null,
    }
  }

  private recorder(requestId: string, phase: 'scoping' | 'research') {
    let next: number | null = null
    let chain = Promise.resolve()
    return (call: Parameters<AdvisorStore['addToolCall']>[3]) => {
      chain = chain.then(async () => {
        next ??= await this.store.toolCallCount(requestId)
        next += 1
        await this.store.addToolCall(requestId, next, phase, call)
      })
      return chain
    }
  }
}
