import { Inject, Injectable, Logger } from '@nestjs/common'
import { adviceSubmission, citationStats, skeletonOf, type StoredAdvice } from '../../domain/advice.js'
import { AdviceStore } from '../../infrastructure/advice.store.js'
import { DivisionDirectory } from '../../infrastructure/division-directory.js'
import { RequestStore } from '../../infrastructure/request.store.js'
import { AdvisorTools } from '../advisor-tools.js'
import { AttachmentsService } from '../attachments.service.js'
import { CitationVerifier } from '../citation-verifier.js'
import { ClaimSupportJudge } from '../claim-support.js'
import { LayoutRunner } from '../layout-runner.js'
import { ADVISOR_MODEL, type AdvisorModel, ModelFailure, modelChoices } from '../ports.js'
import { ADVICE_INSTRUCTIONS } from '../prompts.js'
import { AGENT_LIMITS } from '../run-limits.js'
import { TechnologyReview } from '../technology-review.js'
import type { ToolContext } from '../tools/tool-kit.js'
import { SUBMIT_TOOLS } from '../tools/tool-names.js'
import { requestPart } from './agent-input.js'
import { RequestProgress } from './request-progress.js'
import { projectKeyOf, type RunContext, runMeta } from './run-context.js'
import { optional } from '../../../../shared/errors/missing.js'

const COMMON_DIVISION = 'COMMON'

/** 조사(research R2): 범위가 정해진 권고를 도구로 조사 → 인용 검증 → 저장 → 배치·뒷받침 판정 → 완료 */
@Injectable()
export class ResearchStep {
  private readonly logger = new Logger('research')

  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(AdviceStore) private readonly results: AdviceStore,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(RequestProgress) private readonly progress: RequestProgress,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AdvisorTools) private readonly tools: AdvisorTools,
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(TechnologyReview) private readonly technology: TechnologyReview,
    @Inject(CitationVerifier) private readonly verifier: CitationVerifier,
    @Inject(LayoutRunner) private readonly layout: LayoutRunner,
    @Inject(ClaimSupportJudge) private readonly support: ClaimSupportJudge,
  ) {}

  async run(run: RunContext): Promise<void> {
    const { request, actor, settings } = run
    if (!(await this.progress.startResearch(request.id, ['queued', 'researching']))) return
    const divisionCode = request.division?.code ?? COMMON_DIVISION
    const files = await this.attachments.parts(request.id)
    const result = await this.model.run({
      instructions: ADVICE_INSTRUCTIONS,
      parts: [requestPart(request, await this.attachments.forRequest(request.id)), ...files.parts],
      tools: [
        ...this.tools.research(
          await this.toolContext(run, divisionCode),
          this.progress.recorder(request.id, 'research'),
        ),
        this.tools.submitAdvice(),
      ],
      submitTool: SUBMIT_TOOLS.advice,
      maxToolCalls: AGENT_LIMITS.maxToolCalls,
      timeoutMs: AGENT_LIMITS.timeoutMs,
      ...modelChoices(settings, this.model),
    })
    const parsed = adviceSubmission.safeParse(result.submitted)
    if (!parsed.success)
      throw new ModelFailure('invalid_output', '권고 형식이 맞지 않음', result.fallbackUsed)
    const meta = runMeta(result)
    if (!(await this.store.move(request.id, ['researching'], 'verifying', meta))) return
    const advice = skeletonOf(parsed.data)
    const seen = await this.store.seen(request.id)
    await this.technology.apply(advice, { divisionCode, requirement: request.requirementText, seen })
    await this.verifier.verify(advice, { actor, seen, attachments: files.pages })
    const stats = citationStats(advice)
    await this.results.saveAdvice(request.id, advice, stats)
    await this.layoutAndJudgeSupport(run, advice, stats)
    await this.progress.complete(request, run.started, { ...meta, citations: stats })
  }

  private async toolContext(run: RunContext, divisionCode: string): Promise<ToolContext> {
    const { request } = run
    const projectKey = projectKeyOf(request)
    return {
      actor: run.actor,
      phase: 'research',
      target: {
        divisionCode,
        projectId: projectKey,
        projectKey,
        projectSystemIds: request.projectId ? await this.divisions.projectSystemIds(request.projectId) : [],
      },
      gate: run.gate,
    }
  }

  /**
   * 완료 전에 배치를 저장한다: 완료된 권고가 잠깐 기본 배치로 보였다 바뀌지 않게(FR-010).
   * 인용 뒷받침 판정(011 US1)은 배치와 나란히 돌린다(판정 값은 조회 때 화면 데이터로 들어가 배치와 무관).
   */
  private async layoutAndJudgeSupport(
    { request, actor, settings }: RunContext,
    advice: StoredAdvice,
    stats: { total: number; verified: number; removed: number },
  ): Promise<void> {
    const [, support] = await Promise.all([
      this.layout.run(request, advice, stats, {
        enabled: settings.layoutEnabled,
        ...modelChoices(settings, this.model),
      }),
      optional(
        this.support.forAdvice(actor, advice, { requestId: request.id, divisionId: request.divisionId }),
        this.logger,
        '권고 근거 보강',
      ),
    ])
    if (!support) return
    this.support.applyToAdvice(advice, support)
    await this.results.saveAdvice(request.id, advice, stats)
  }
}
