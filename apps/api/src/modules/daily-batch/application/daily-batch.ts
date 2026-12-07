import { Inject, Injectable, Logger } from '@nestjs/common'
import { SampleWriter } from '../../advisor/index.js'
import { SunsetCheck } from '../../baselines/index.js'
import { ComplianceDeadlines } from '../../compliance/index.js'
import { AdrImportCleanup } from '../../decisions/index.js'
import { FindingDeadlines } from '../../gate-reviews/index.js'
import { TechIntelSync } from '../../tech-intel/index.js'

export type JobOutcome = { ok: true; ms: number; result: unknown } | { ok: false; ms: number; error: string }

export interface DailyBatchResult {
  ok: boolean
  jobs: Record<string, JobOutcome>
}

/**
 * 매일 한 번 도는 일들을 하나로 묶는다(Vercel Hobby 크론 제약). 빠른 정리·기한 점검을 먼저, 외부 호출이 많은 기술 동향을
 * 마지막에 돌린다. 한 일이 실패해도 다음 일은 돈다
 */
@Injectable()
export class DailyBatch {
  private readonly logger = new Logger('daily-batch')

  constructor(
    @Inject(AdrImportCleanup) private readonly adrImports: AdrImportCleanup,
    @Inject(SunsetCheck) private readonly sunsets: SunsetCheck,
    @Inject(FindingDeadlines) private readonly findings: FindingDeadlines,
    @Inject(ComplianceDeadlines) private readonly compliance: ComplianceDeadlines,
    @Inject(TechIntelSync) private readonly techIntel: TechIntelSync,
    @Inject(SampleWriter) private readonly samples: SampleWriter,
  ) {}

  async run(now = new Date()): Promise<DailyBatchResult> {
    const steps: [string, () => Promise<unknown>][] = [
      ['adr-import-cleanup', () => this.adrImports.run()],
      ['baseline-sunsets', () => this.sunsets.run(now)],
      ['finding-deadlines', () => this.findings.run(now)],
      ['compliance-deadlines', () => this.compliance.run(now)],
      ['tech-intel', () => this.techIntel.run(now)],
      ['ai-samples', () => this.samples.refresh(now)],
    ]
    const jobs: Record<string, JobOutcome> = {}
    for (const [name, step] of steps) {
      const started = Date.now()
      try {
        const result = await step()
        jobs[name] = { ok: true, ms: Date.now() - started, result }
      } catch (cause) {
        const error = (cause instanceof Error ? cause.message : String(cause)).slice(0, 300)
        this.logger.error(`${name}: ${error}`)
        jobs[name] = { ok: false, ms: Date.now() - started, error }
      }
    }
    return { ok: Object.values(jobs).every((j) => j.ok), jobs }
  }
}
