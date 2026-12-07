import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { attachDatabasePool } from '@vercel/functions'
import pg from 'pg'
import { PrismaClient } from '../../generated/prisma/client.js'
import { APP_CONFIG } from '../config/config.module.js'
import type { AppConfig } from '../config/config.schema.js'

/**
 * 인스턴스당 DB 연결. Supabase 풀러의 클라이언트 한도(EMAXCONN, 200)를 서버리스 인스턴스들이 나눠 쓴다.
 * 쉬는 연결은 빨리 닫고(IDLE_MS), attachDatabasePool로 Vercel이 인스턴스를 멈추기 전에 쉬는 연결을 닫게 한다
 * (멈춘 인스턴스가 연결을 쥔 채 쌓이지 않게. Vercel 밖에서는 아무 일도 안 함).
 * POOL_MAX는 그대로 5 — 더 줄이면 한 인스턴스의 동시 요청들이 트랜잭션 연결을 서로 기다릴 수 있다.
 * 풀을 밖에서 만들어 넘기므로 disposeExternalPool로 $disconnect가 풀까지 닫게 한다 — 안 그러면 스크립트(시드·E2E 보조)가
 * 쉬는 연결이 닫힐 때까지(IDLE_MS) 끝나지 않는다.
 */
const POOL_MAX = 5
const IDLE_MS = 5_000

export function createPrismaClient(connectionString: string): PrismaClient {
  const pool = new pg.Pool({ connectionString, max: POOL_MAX, idleTimeoutMillis: IDLE_MS })
  attachDatabasePool(pool)
  return new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) })
}

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: PrismaClient

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.client = createPrismaClient(config.DATABASE_URL)
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect()
  }
}
