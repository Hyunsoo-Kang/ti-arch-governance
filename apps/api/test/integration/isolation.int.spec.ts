import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { approve, draft, errorCode, kernelOf, subjectOf } from '../support/artifacts.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser } from '../support/session.js'

describe('사업부문 격리 (FR-013, FR-015)', () => {
  let t: TestApp
  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('금융 사용자는 항공 산출물을 404로만 보고 본문을 받지 못하며 거부마다 감사가 남는다', async () => {
    const air = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'AIR' }] })
    const fin = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const actor = await subjectOf(t, air.id)
    const { code } = await kernelOf(t).create(
      actor,
      draft({ type: 'ADR', divisionCode: 'AIR', body: { secret: '항공 기밀' } }),
    )
    await approve(t, actor, actor, code, 1)

    for (const path of [`/artifacts/${code}`, `/artifacts/${code}/versions/1`, `/artifacts/${code}/links`]) {
      const res = await t
        .http()
        .get(`/api/v1${path}`)
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', fin.cookie)
        .expect(404)
      expect(JSON.stringify(res.body)).not.toContain('항공 기밀')
    }
    const denials = await ownerDb().auditEntry.findMany({
      where: { action: 'artifact.access_denied', targetId: code },
    })
    expect(denials).toHaveLength(3)
    expect(denials.every((d) => d.actorId === fin.id)).toBe(true)
    const finActor = await subjectOf(t, fin.id)
    expect(await errorCode(kernelOf(t).transition(finActor, code, 1, 'in_review'))).toBe('not-found')
  })
})
