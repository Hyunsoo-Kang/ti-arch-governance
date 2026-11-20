import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AuditRecorder } from '../../src/modules/audit/index.js'
import { Database } from '../../src/shared/prisma/transaction.js'
import { requestContext } from '../../src/shared/request-context/request-context.js'
import { createTestApp, type TestApp } from '../support/app.js'
import { appDb, ownerDb, resetDatabase } from '../support/db.js'

describe('감사 이력 불변성', () => {
  let t: TestApp
  let audit: AuditRecorder
  let db: Database

  beforeAll(async () => {
    t = await createTestApp()
    audit = t.app.get(AuditRecorder)
    db = t.app.get(Database)
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  const inContext = <T>(fn: () => Promise<T>) =>
    requestContext.run({ traceId: 'trace-test-0001', ip: '10.0.0.1', actorId: null }, fn)

  it('업무 트랜잭션과 함께 커밋된다', async () => {
    await inContext(() => db.transaction(() => audit.record({ action: 'test.ok', targetType: 'test' })))
    const rows = await ownerDb().auditEntry.findMany()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ action: 'test.ok', traceId: 'trace-test-0001', ip: '10.0.0.1' })
  })

  it('업무 트랜잭션이 롤백되면 함께 사라진다', async () => {
    await expect(
      inContext(() =>
        db.transaction(async () => {
          await audit.record({ action: 'test.rollback', targetType: 'test' })
          throw new Error('업무 실패')
        }),
      ),
    ).rejects.toThrow('업무 실패')
    expect(await ownerDb().auditEntry.count()).toBe(0)
  })

  it('민감 값은 전/후 기록에서 제거한다', async () => {
    await inContext(() =>
      audit.record({
        action: 'test.sanitize',
        targetType: 'test',
        after: { name: '김', code: '123456', nested: { tokenHash: 'x', keep: 1 } },
      }),
    )
    const row = await ownerDb().auditEntry.findFirstOrThrow()
    expect(row.after).toEqual({ name: '김', nested: { keep: 1 } })
  })

  it('앱 역할은 감사 기록을 수정·삭제·비울 수 없다', async () => {
    await inContext(() => audit.record({ action: 'test.keep', targetType: 'test' }))
    const app = appDb()
    try {
      await expect(app.$executeRawUnsafe(`UPDATE audit_entry SET action = 'x'`)).rejects.toThrow()
      await expect(app.$executeRawUnsafe(`DELETE FROM audit_entry`)).rejects.toThrow()
      await expect(app.$executeRawUnsafe(`TRUNCATE audit_entry`)).rejects.toThrow()
    } finally {
      await app.$disconnect()
    }
    expect(await ownerDb().auditEntry.count()).toBe(1)
  })

  it('소유자 역할도 트리거 때문에 수정·삭제할 수 없다', async () => {
    await inContext(() => audit.record({ action: 'test.keep', targetType: 'test' }))
    await expect(ownerDb().$executeRawUnsafe(`UPDATE audit_entry SET action = 'x'`)).rejects.toThrow(
      /append-only/,
    )
    await expect(ownerDb().$executeRawUnsafe(`DELETE FROM audit_entry`)).rejects.toThrow(/append-only/)
  })
})
