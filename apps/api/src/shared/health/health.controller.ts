import { Controller, Get, Header, Inject, Logger, Res } from '@nestjs/common'
import { ApiExcludeEndpoint, ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { Public } from '../authz/index.js'
import { Database } from '../prisma/transaction.js'
import { HealthDto } from './health.dto.js'

/** DB 응답을 이보다 오래 기다리지 않는다 — 헬스체크가 걸린 연결 때문에 함께 멈추지 않게 */
const DB_TIMEOUT_MS = 2_000

@ApiTags('health')
@Controller()
export class HealthController {
  private readonly logger = new Logger(HealthController.name)

  constructor(@Inject(Database) private readonly db: Database) {}

  /** 서비스 안내. 전역 접두사(api/v1) 밖의 루트(/) — 배포 주소를 열었을 때 404 대신 보인다 */
  @Get()
  @Public()
  @ApiExcludeEndpoint()
  root(): { service: string; health: string; docs: string } {
    return { service: 'ti-arch-governance-api', health: '/api/v1/health', docs: '/api/v1/docs' }
  }

  /** 가용성 확인(모니터링·배포 확인용). DB까지 닿으면 200, 아니면 503 */
  @Get('health')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: HealthDto })
  @ApiServiceUnavailableResponse({ type: HealthDto, description: 'DB에 닿지 않음' })
  async health(@Res({ passthrough: true }) res: Response): Promise<HealthDto> {
    const database = await this.pingDatabase()
    if (database === 'down') res.status(503)
    return { status: database === 'up' ? 'ok' : 'error', database }
  }

  private async pingDatabase(): Promise<'up' | 'down'> {
    let timer: NodeJS.Timeout | undefined
    try {
      await Promise.race([
        this.db.client.$queryRaw`SELECT 1`,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`DB 응답 없음(${DB_TIMEOUT_MS}ms)`)), DB_TIMEOUT_MS)
        }),
      ])
      return 'up'
    } catch (cause) {
      this.logger.error({ msg: '헬스체크 DB 확인 실패', err: cause })
      return 'down'
    } finally {
      clearTimeout(timer)
    }
  }
}
