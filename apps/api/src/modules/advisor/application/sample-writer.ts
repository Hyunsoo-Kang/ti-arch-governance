import { Inject, Injectable, Logger } from '@nestjs/common'
import { type Samples, cleanSamples, SAMPLE_TTL_MS, samplesSubmission } from '../domain/samples.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { type SamplePool, SampleStore } from '../infrastructure/sample.store.js'
import { readSubmission } from './agent/read-submission.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentTool,
  BACKGROUND_RUNNER,
  type BackgroundRunner,
  modelChoices,
} from './ports.js'
import { SAMPLES_INSTRUCTIONS } from './prompts.js'
import { submitTool } from './tools/tool-kit.js'
import { SUBMIT_TOOLS } from './tools/tool-names.js'
import { TransferPolicy } from './transfer-policy.js'

const SUBMIT = SUBMIT_TOOLS.samples
const TIMEOUT_MS = 60_000

export type SampleRefresh =
  { generated: true; counts: Record<string, number> } | { generated: false; reason: string }

/**
 * 화면 예시 문장(047): 하루 한 번 실제 데이터 이름으로 만든다(호출 1회). 비었거나 오래됐으면 화면이 읽을 때 뒤에서 만든다.
 * AI가 꺼졌거나 키가 없으면 만들지 않고 화면은 고정 예시를 쓴다
 */
@Injectable()
export class SampleWriter {
  private readonly logger = new Logger('samples')
  private inFlight = false

  constructor(
    @Inject(SampleStore) private readonly store: SampleStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(BACKGROUND_RUNNER) private readonly background: BackgroundRunner,
  ) {}

  /** 지금 묶음. 비었거나 오래됐으면 뒤에서 새로 만들기 시작한다(이번 응답은 기다리지 않는다) */
  async current(now = new Date()): Promise<SamplePool> {
    const pool = await this.store.read()
    const stale = !pool.generatedAt || now.getTime() - pool.generatedAt.getTime() > SAMPLE_TTL_MS
    if (stale && !this.inFlight) {
      this.inFlight = true
      this.background.run('ai-samples', async () => {
        try {
          await this.refresh(now)
        } finally {
          this.inFlight = false
        }
      })
    }
    return pool
  }

  async refresh(now = new Date()): Promise<SampleRefresh> {
    const settings = await this.settings.read()
    if (!settings.enabled) return { generated: false, reason: 'ai-disabled' }
    if (!this.model.configured(settings.primaryProvider))
      return { generated: false, reason: 'ai-unavailable' }
    const gate = await this.transfer.load()
    const material = await this.store.material((codes) => gate.blocked(codes))
    const result = await this.model.run({
      instructions: SAMPLES_INSTRUCTIONS,
      parts: [{ type: 'text', text: `<material>\n${JSON.stringify(material)}\n</material>` }],
      tools: [submitTool(SUBMIT, '예시 문장을 낸다(한 번)', samplesSubmission) as AgentTool],
      submitTool: SUBMIT,
      maxToolCalls: 1,
      timeoutMs: TIMEOUT_MS,
      ...modelChoices(settings, this.model),
    })
    const samples: Samples = cleanSamples(
      readSubmission(samplesSubmission, result.submitted, {
        logger: this.logger,
        requestId: 'samples',
        what: '예시 문장',
        fallbackUsed: result.fallbackUsed,
      }),
    )
    await this.store.save(samples, { provider: result.provider, model: result.model }, now)
    return {
      generated: true,
      counts: Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, v.length])),
    }
  }
}
