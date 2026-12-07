import { AsyncLocalStorage } from 'node:async_hooks'
import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client.js'
import { PrismaService } from './prisma.service.js'

export type Db = Prisma.TransactionClient

type AfterCommit = () => Promise<void>

/** 진행 중인 가장 바깥 트랜잭션. 안쪽 transaction()은 새로 열지 않고 이 트랜잭션에 합류한다 */
interface Scope {
  readonly tx: Db
  readonly afterCommit: AfterCommit[]
}

const current = new AsyncLocalStorage<Scope>()

@Injectable()
export class Database {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  get client(): Db {
    return current.getStore()?.tx ?? this.prisma.client
  }

  detached<T>(fn: () => Promise<T>): Promise<T> {
    return current.exit(fn)
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    if (current.getStore()) return fn()
    const afterCommit: AfterCommit[] = []
    const result = await this.prisma.client.$transaction((tx) => current.run({ tx, afterCommit }, fn), {
      timeout: 10_000,
    })
    // 여기는 커밋이 끝난 뒤이고 트랜잭션 밖이다. 롤백되면 위에서 throw되어 예약한 작업은 버려진다
    for (const task of afterCommit) await task()
    return result
  }

  /**
   * 커밋 뒤에 할 작업을 예약한다. 트랜잭션 안이면 가장 바깥 트랜잭션이 커밋된 뒤 순서대로 실행하고(롤백되면 실행하지
   * 않는다), 트랜잭션 밖이면 바로 실행한다. 작업은 자기 트랜잭션을 스스로 열고 실패도 스스로 처리해야 한다 — 새어 나온
   * 오류는 호출자에게 전달되지만 이미 끝난 커밋은 되돌리지 않는다.
   */
  async afterCommit(task: AfterCommit): Promise<void> {
    const scope = current.getStore()
    if (scope) scope.afterCommit.push(task)
    else await task()
  }
}
