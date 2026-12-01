import { Injectable, Logger } from '@nestjs/common'
import type { BackgroundRunner } from '../application/ports.js'

/** 로컬·테스트: 같은 프로세스에서 비동기로 돌린다. 진행 중 작업은 settle()로 기다릴 수 있다(테스트) */
@Injectable()
export class InlineRunner implements BackgroundRunner {
  private readonly logger = new Logger('advisor')
  private readonly pending = new Set<Promise<void>>()

  run(name: string, task: () => Promise<void>): void {
    const job = task()
      .catch((error: unknown) =>
        this.logger.error(`${name} 실패: ${error instanceof Error ? error.message : String(error)}`),
      )
      .finally(() => this.pending.delete(job))
    this.pending.add(job)
  }

  async settle(): Promise<void> {
    while (this.pending.size > 0) await Promise.all([...this.pending])
  }
}
