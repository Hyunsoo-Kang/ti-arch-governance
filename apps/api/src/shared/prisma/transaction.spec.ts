import { describe, expect, it } from 'vitest'
import type { PrismaService } from './prisma.service.js'
import { Database } from './transaction.js'

/** $transaction을 흉내 낸다: 콜백이 throw하면 롤백(그대로 다시 throw), 아니면 커밋 */
function fakeDatabase(log: string[]): Database {
  const prisma = {
    client: {
      $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
        log.push('begin')
        try {
          const result = await fn({})
          log.push('commit')
          return result
        } catch (error) {
          log.push('rollback')
          throw error
        }
      },
    },
  } as unknown as PrismaService
  return new Database(prisma)
}

const step = (log: string[], entry: string) => (): Promise<void> => {
  log.push(entry)
  return Promise.resolve()
}

describe('Database.afterCommit', () => {
  it('트랜잭션 밖이면 바로 실행한다', async () => {
    const log: string[] = []
    await fakeDatabase(log).afterCommit(step(log, 'task'))
    expect(log).toEqual(['task'])
  })

  it('안쪽 트랜잭션에서 예약해도 가장 바깥 트랜잭션이 커밋된 뒤 실행한다', async () => {
    const log: string[] = []
    const db = fakeDatabase(log)
    await db.transaction(async () => {
      await db.transaction(async () => {
        await db.afterCommit(step(log, 'task'))
        log.push('inner done')
      })
      log.push('outer done')
    })
    expect(log).toEqual(['begin', 'inner done', 'outer done', 'commit', 'task'])
  })

  it('예약한 작업은 트랜잭션 밖에서 돈다(그 안의 transaction()은 새 트랜잭션을 연다)', async () => {
    const log: string[] = []
    const db = fakeDatabase(log)
    await db.transaction(async () => {
      await db.afterCommit(() => db.transaction(step(log, 'task')))
    })
    expect(log).toEqual(['begin', 'commit', 'begin', 'task', 'commit'])
  })

  it('롤백되면 예약한 작업을 실행하지 않는다', async () => {
    const log: string[] = []
    const db = fakeDatabase(log)
    await expect(
      db.transaction(async () => {
        await db.afterCommit(step(log, 'task'))
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')
    expect(log).toEqual(['begin', 'rollback'])
  })
})
