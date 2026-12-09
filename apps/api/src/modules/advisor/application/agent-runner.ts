import { Inject, Injectable } from '@nestjs/common'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { RequestStore } from '../infrastructure/request.store.js'
import { DraftCheckStep } from './agent/draft-check-step.js'
import { ProposalStep } from './agent/proposal-step.js'
import { RequestProgress } from './agent/request-progress.js'
import { ResearchStep } from './agent/research-step.js'
import type { RunContext } from './agent/run-context.js'
import { ScopingStep } from './agent/scoping-step.js'
import { ModelFailure } from './ports.js'
import { TransferPolicy } from './transfer-policy.js'

/**
 * 요청 하나를 끝까지 돌린다(research R2·R3): 범위 확인 → (사람 확인) → 조사 → 인용 검증 → 저장.
 * 실패는 요청을 failed로 남기고 다시 던지지 않는다(백그라운드 실행).
 */
@Injectable()
export class AgentRunner {
  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
    @Inject(RequestProgress) private readonly progress: RequestProgress,
    @Inject(ScopingStep) private readonly scoping: ScopingStep,
    @Inject(ResearchStep) private readonly research: ResearchStep,
    @Inject(DraftCheckStep) private readonly draftCheck: DraftCheckStep,
    @Inject(ProposalStep) private readonly proposal: ProposalStep,
  ) {}

  async run(requestId: string): Promise<void> {
    const request = await this.store.get(requestId)
    if (!request) return
    const started = Date.now()
    try {
      const actor = await this.subjects.load(request.requesterId)
      if (!actor?.active) throw new ModelFailure('provider_error', '요청자를 읽을 수 없음')
      const settings = await this.settings.read()
      const gate = await this.transfer.load()
      await this.step({ request, actor, settings, gate, started })
    } catch (error) {
      await this.progress.fail(request, error, started)
    }
  }

  /** 054 제안 초안 장 다시 쓰기. 요청은 이미 완료 상태라 상태를 바꾸지 않고 장 판만 채운다 */
  async rewriteSection(
    requestId: string,
    rewriterId: string,
    section: { id: string; key: string; instruction: string | null },
  ): Promise<void> {
    const request = await this.store.get(requestId)
    if (!request) return
    const [actor, rewriter] = await Promise.all([
      this.subjects.load(request.requesterId),
      this.subjects.load(rewriterId),
    ])
    if (!actor || !rewriter?.active) return
    const settings = await this.settings.read()
    const gate = await this.transfer.load()
    await this.proposal.rewrite({ request, actor, settings, gate, started: Date.now() }, rewriter, section)
  }

  private step(run: RunContext): Promise<void> {
    switch (run.request.kind) {
      case 'advice':
        return run.request.division ? this.research.run(run) : this.scoping.run(run)
      case 'draft_check':
        return this.draftCheck.run(run)
      case 'proposal':
        return this.proposal.run(run)
      default: {
        const unknown: never = run.request.kind
        throw new ModelFailure('invalid_output', `모르는 요청 종류 ${String(unknown)}`)
      }
    }
  }
}
