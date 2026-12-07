import { readSubmission } from './read-submission.js'
import { Inject, Injectable, Logger } from '@nestjs/common'
import { Database } from '../../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../../audit/index.js'
import { ProjectService } from '../../../taxonomy/index.js'
import { DivisionDirectory } from '../../infrastructure/division-directory.js'
import { RequestStore, type Transition } from '../../infrastructure/request.store.js'
import { AdvisorTools } from '../advisor-tools.js'
import { AttachmentsService } from '../attachments.service.js'
import { ADVISOR_MODEL, type AdvisorModel, type AgentRunResult, modelChoices } from '../ports.js'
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
    @Inject(Database) private readonly db: Database,
  ) {}

  async run(run: RunContext): Promise<void> {
    const { request } = run
    if (!(await this.store.move(request.id, 'scoping'))) return
    const result = await this.propose(run)
    const submitted = readSubmission(proposeScopeInput, result.submitted, {
      logger: this.logger,
      requestId: request.id,
      what: '범위 제안',
      fallbackUsed: result.fallbackUsed,
    })
    const { proposal, project } = await this.readableProposal(run, submitted)
    const judgment = await optional(
      this.scopeJudge.judge(run.actor, request, proposal),
      this.logger,
      '범위 판정',
    )
    // 제안·판정 영역·실행 메타는 다음 상태로 옮기는 갱신 하나에 싣는다(반쯤 쓴 제안이 남지 않게)
    const changes: Transition = {
      provider: result.provider,
      model: result.model,
      fallbackUsed: result.fallbackUsed,
      proposedScope: { ...proposal, reason: submitted.reason, ...(judgment ? { judgment } : {}) },
      ...(judgment && request.areas.length === 0 ? { areas: judgedAreas(judgment) } : {}),
    }
    if (judgment?.autoConfirmed && (await this.autoConfirm(run, proposal, project, judgment, changes))) return
    // 전이와 알림을 한 트랜잭션에: 전이만 커밋되면 전이가 다시 성공하지 않아 알림을 보낼 길이 없다
    await this.db.transaction(async () => {
      if (await this.store.move(request.id, 'awaiting_scope', changes))
        await this.notifier.scopeNeeded(request.id, request.requesterId)
    })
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
    changes: Transition,
  ): Promise<boolean> {
    const { request } = run
    const divisionId = await this.divisions.idOf(proposal.divisionCode)
    if (!divisionId) return false
    const moved = await this.db.transaction(async () => {
      if (
        !(await this.store.move(request.id, 'researching', {
          ...changes,
          divisionId,
          projectId: proposal.projectCode && project ? project.id : null,
          systemId: request.systemId,
        }))
      )
        return false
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
      return true
    })
    if (!moved) return true
    const scoped = await this.store.get(request.id)
    if (scoped) await this.research.run({ ...run, request: scoped })
    return true
  }
}
