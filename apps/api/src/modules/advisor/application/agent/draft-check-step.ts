import { Inject, Injectable, Logger } from '@nestjs/common'
import { findingsSubmission } from '../../domain/findings.js'
import { RequestStore } from '../../infrastructure/request.store.js'
import { AdvisorTools } from '../advisor-tools.js'
import { ArtifactDigests, cachedDigests } from '../artifact-digest.js'
import { DraftCheck } from '../draft-check.js'
import { DraftScoring } from '../draft-scoring.js'
import { readSubmission } from './read-submission.js'
import { ADVISOR_MODEL, type AdvisorModel, ModelFailure, modelChoices } from '../ports.js'
import { DRAFT_CHECK_INSTRUCTIONS } from '../prompts.js'
import { AGENT_LIMITS } from '../run-limits.js'
import type { ToolContext } from '../tools/tool-kit.js'
import { SUBMIT_TOOLS } from '../tools/tool-names.js'
import { draftPart } from './agent-input.js'
import { RequestProgress } from './request-progress.js'
import { NO_TARGET, type RunContext, runMeta } from './run-context.js'

/** 초안 점검(US4): 초안·시스템 사실을 데이터 블록으로 주고 지적을 받는다 */
@Injectable()
export class DraftCheckStep {
  private readonly logger = new Logger('draft-check')
  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(RequestProgress) private readonly progress: RequestProgress,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AdvisorTools) private readonly tools: AdvisorTools,
    @Inject(DraftCheck) private readonly drafts: DraftCheck,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(DraftScoring) private readonly scoring: DraftScoring,
  ) {}

  async run({ request, actor, settings, gate, started }: RunContext): Promise<void> {
    if (!request.target) throw new ModelFailure('invalid_output', '점검 대상 없음')
    if (!(await this.progress.startResearch(request.id))) return
    const target = await this.drafts.target(actor, `${request.target.code}@v${request.target.versionNo}`)
    const { draft, facts } = await this.drafts.material(actor, target)
    const ctx: ToolContext = {
      actor,
      phase: 'research',
      target: { ...NO_TARGET, divisionCode: target.divisionCodes[0] ?? null },
      gate,
    }
    const result = await this.model.run({
      instructions: DRAFT_CHECK_INSTRUCTIONS,
      parts: [draftPart(draft, facts)],
      tools: [
        ...this.tools.research(ctx, this.progress.recorder(request.id, 'research')),
        this.tools.submitFindings(),
      ],
      submitTool: SUBMIT_TOOLS.findings,
      maxToolCalls: AGENT_LIMITS.draftToolCalls,
      timeoutMs: AGENT_LIMITS.timeoutMs,
      ...modelChoices(settings, this.model),
    })
    const submitted = readSubmission(findingsSubmission, result.submitted, {
      logger: this.logger,
      requestId: request.id,
      what: '지적',
      fallbackUsed: result.fallbackUsed,
    })
    const meta = runMeta(result)
    if (!(await this.store.move(request.id, 'verifying', meta))) return
    const seen = await this.store.seen(request.id)
    // ADR이면 기준표 점수(011 US3)를 지적 저장과 나란히 매긴다. 점수는 실패해도 지적 저장을 막지 않는다
    const [count] = await Promise.all([
      this.drafts.save(request.id, target.type, facts, submitted, seen, cachedDigests(this.digests, actor)),
      target.type === 'ADR' ? this.scoring.score(request.id) : Promise.resolve(false),
    ])
    await this.progress.complete(request, started, { ...meta, kind: 'draft_check', findings: count })
  }
}
