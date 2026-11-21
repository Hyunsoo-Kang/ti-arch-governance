import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { draft, errorCode, kernelOf, subjectOf } from '../support/artifacts.js'
import { divisionId, ownerDb, resetDatabase } from '../support/db.js'
import { createUser } from '../support/session.js'

describe('부문 이동 (FR-011)', () => {
  let t: TestApp
  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('금융 → 물류로 옮긴 작성자는 본인 금융 산출물을 보기만 하고 남의 금융 산출물은 볼 수 없다', async () => {
    const mover = await createUser({
      grants: [{ role: 'architect', area: 'TA', division: 'FIN' }],
      name: '이동자',
    })
    const colleague = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const kernel = kernelOf(t)
    const own = await kernel.create(
      await subjectOf(t, mover.id),
      draft({ type: 'ADR', divisionCode: 'FIN', title: '내 결정' }),
    )
    const others = await kernel.create(
      await subjectOf(t, colleague.id),
      draft({ type: 'ADR', divisionCode: 'FIN' }),
    )

    await ownerDb().roleAssignment.updateMany({
      where: { userId: mover.id },
      data: { revokedAt: new Date(), revokedBy: mover.id },
    })
    await ownerDb().roleAssignment.create({
      data: {
        userId: mover.id,
        role: 'architect',
        architectArea: 'TA',
        divisionId: await divisionId('LOG'),
        grantedBy: mover.id,
      },
    })

    const get = (path: string) =>
      t.http().get(`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', mover.cookie)
    const mine = await get(`/artifacts/${own.code}`).expect(200)
    expect(mine.body).toMatchObject({
      readOnly: true,
      author: { id: mover.id, name: '이동자' },
      divisions: [{ code: 'FIN' }],
    })
    await get(`/artifacts/${others.code}`).expect(404)
    const moved = await subjectOf(t, mover.id)
    expect(await errorCode(kernel.editDraft(moved, own.code, 1, 0, { title: '수정' }))).toBe('forbidden')
    expect(await errorCode(kernel.transition(moved, own.code, 1, 'in_review'))).toBe('forbidden')
  })
})
