import { Logger } from '@nestjs/common'
import { waitUntil } from '@vercel/functions'
import type { BackgroundRunner } from '../application/ports.js'

/**
 * Vercel: 응답을 보낸 뒤에도 함수가 작업을 끝낼 때까지 살아 있게 한다(research R3, ADR-0023).
 * Fluid compute 기본 최대 실행 시간(300초) 안에서 돈다. 멈추면 요청을 읽을 때 시간 초과로 끝난다.
 */
export class VercelRunner implements BackgroundRunner {
  private readonly logger = new Logger('advisor')

  run(name: string, task: () => Promise<void>): void {
    waitUntil(
      task().catch((error: unknown) =>
        this.logger.error(`${name} 실패: ${error instanceof Error ? error.message : String(error)}`),
      ),
    )
  }
}
