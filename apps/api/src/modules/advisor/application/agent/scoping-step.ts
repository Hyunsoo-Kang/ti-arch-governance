import { Inject, Injectable, Logger } from '@nestjs/common'
import { AuditRecorder } from '../../../audit/index.js'
import { ProjectService } from '../../../taxonomy/index.js'
import { DivisionDirectory } from '../../infrastructure/division-directory.js'
import { RequestStore } from '../../infrastructure/request.store.js'
import { AdvisorTools } from '../advisor-tools.js'
import { AttachmentsService } from '../attachments.service.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentRunResult,
  ModelFailure,
  modelChoices,
} from '../ports.js'
import { SCOPING_INSTRUCTIONS } from '../prompts.js'
import { RequestNotifier } from '../request-notifier.js'
import { AGENT_LIMITS } from '../run-limits.js'
import { judgedAreas, ScopeJudge, type ScopeJudgment, type ScopeProposal } from '../scope-judge.js'
import { proposeScopeInput } from '../tools/scope-tools.js'
import { SUBMIT_TOOLS } from '../tools/tool-names.js'
import { requestPart } from './agent-input.js'
import { RequestProgress } from './request-progress.js'
import { ResearchStep } from './research-step.js'
import { NO_TARGET, type RunContext } from './run-context.js'
import { optional } from '../../../../shared/errors/missing.js'

const COMMON_DIVISION = 'COMMON'

type ProposedProject = Awaited<ReturnType<ProjectService['findByKey']>>

/** 범위 확인(research R2): 부문·프로젝트를 추정해 사람 확인을 기다린다. 판정 신뢰도가 높으면 바로 조사로 */
@Injectable()
export class ScopingStep {
  private readonly logger = new Logger('scoping')

  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(RequestProgress) private readonly progress: RequestProgress,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AdvisorTools) private readonly tools: AdvisorTools,
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(ScopeJudge) private readonly scopeJudge: ScopeJudge,
    @Inject(RequestNotifier) private readonly notifier: RequestNotifier,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(ResearchStep) private readonly research: ResearchStep,
  ) {}

  async run(run: RunContext): Promise<void> {
    const { request } = run
    if (!(await this.store.move(request.id, ['queued'], 'scoping'))) return
    const result = await this.propose(run)
    const parsed = proposeScopeInput.safeParse(result.submitted)
    if (!parsed.success)
      throw new ModelFailure('invalid_output', '범위 제안 형식이 맞지 않음', result.fallbackUsed)
    const { proposal, project } = await this.readableProposal(run, parsed.data)
    const judgment = await optional(
      this.scopeJudge.judge(run.actor, request, proposal),
      this.logger,
      '범위 판정',
    )
    await this.store.propose(request.id, {
      ...proposal,
      reason: parsed.data.reason,
      ...(judgment ? { judgment } : {}),
    })
    if (judgment && request.areas.length === 0) await this.store.setAreas(request.id, judgedAreas(judgment))
    const meta = { provider: result.provider, model: result.model, fallbackUsed: result.fallbackUsed }
    if (judgment?.autoConfirmed && (await this.autoConfirm(run, proposal, project, judgment, meta))) return
    if (await this.store.move(request.id, ['scoping'], 'awaiting_scope', meta))
      await this.notifier.scopeNeeded(request.id, request.requesterId)
  }

  private async propose({ request, actor, settings, gate }: RunContext): Promise<AgentRunResult> {
    return this.model.run({
      instructions: SCOPING_INSTRUCTIONS,
      parts: [
        requestPart(request, await this.attachments.forRequest(request.id)),
        ...(await this.attachments.parts(request.id)).parts,
      ],
      tools: this.tools.scoping(
        { actor, phase: 'scoping', target: { ...NO_TARGET }, gate },
        this.progress.recorder(request.id, 'scoping'),
      ),
      submitTool: SUBMIT_TOOLS.scope,
      maxToolCalls: AGENT_LIMITS.scopingToolCalls,
      timeoutMs: AGENT_LIMITS.timeoutMs,
      ...modelChoices(settings, this.model),
    })
  }

  /** 볼 수 없는 부문·진행 중이 아닌 프로젝트는 제안에서 뺀다 */
  private async readableProposal(
    { actor }: RunContext,
    submitted: {
      divisionCode: string
      projectCode?: string | undefined
      newProjectName?: string | undefined
    },
  ): Promise<{ proposal: ScopeProposal; project: ProposedProject }> {
    const readable = this.projects.readableDivisions(actor)
    const division =
      readable === null || readable.includes(submitted.divisionCode) ? submitted.divisionCode : null
    const project =
      division && submitted.projectCode
        ? await this.projects.findByKey(actor, division, submitted.projectCode)
        : null
    return {
      proposal: {
        divisionCode: division ?? readable?.find((d) => d !== COMMON_DIVISION) ?? COMMON_DIVISION,
        projectCode: project?.status === 'active' ? project.code : null,
        newProjectName: project ? null : (submitted.newProjectName ?? null),
      },
      project,
    }
  }

  /** 범위 신뢰도(011 US2)가 높으면 확인 없이 조사로 넘긴다. 넘겼으면 true */
  private async autoConfirm(
    run: RunContext,
    proposal: ScopeProposal,
    project: ProposedProject,
    judgment: ScopeJudgment,
    meta: { provider: string; model: string; fallbackUsed: boolean },
  ): Promise<boolean> {
    const { request } = run
    const divisionId = await this.divisions.idOf(proposal.divisionCode)
    if (!divisionId) return false
    await this.store.setScope(request.id, {
      divisionId,
      projectId: proposal.projectCode && project ? project.id : null,
      systemId: request.systemId,
    })
    if (!(await this.store.move(request.id, ['scoping'], 'researching', meta))) return true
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
    if (scoped) await this.research.run({ ...run, request: scoped })
    return true
  }
}
