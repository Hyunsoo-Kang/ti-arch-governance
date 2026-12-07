import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReviewSupport } from '../../src/modules/reviews/application/review-support.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { principleV2Fields } from '../support/principle-fields.js'
import { createUser, type TestUser } from '../support/session.js'

/**
 * 비활성화·역할 회수 뒤 검토 요청 정리(035, 2026-12-07 결정): 계정 변경은 항상 커밋되고, 검토 요청 정리는 커밋 뒤 요청마다
 * 따로 한다. 정리가 실패하면 그 요청은 손대지 않고 관리자에게 할 일로 넘긴다.
 */
describe('검토자 자격 상실 정리 (035)', () => {
  let t: TestApp
  let admin: TestUser
  const call = (method: 'get' | 'post' | 'patch' | 'delete', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)
  const ta = () => createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })

  /** kim이 만든 원칙에 lee·park 검토를 요청하고 lee가 승인해 park 결정만 남은 상태 */
  const waitingOnPark = async () => {
    const kim = await ta()
    const lee = await ta()
    const park = await ta()
    const code = (
      (
        await call('post', '/principles', kim)
          .send({
            area: 'TA',
            name: '검토 원칙',
            scope: { kind: 'divisions', codes: ['FIN'] },
            ...principleV2Fields,
          })
          .expect(201)
      ).body as { code: string }
    ).code
    await call('post', `/principles/${code}/versions/1/review-request`, kim)
      .send({ reviewerIds: [lee.id, park.id] })
      .expect(201)
    await call('post', `/principles/${code}/versions/1/decisions`, lee)
      .send({ decision: 'approve' })
      .expect(200)
    return { kim, park, code }
  }
  const status = async (user: TestUser, code: string) =>
    ((await call('get', `/principles/${code}/versions/1`, user).expect(200)).body as { status: string })
      .status
  const parkPending = (parkId: string) =>
    ownerDb().artifactReviewer.count({ where: { userId: parkId, removedAt: null, decision: 'pending' } })
  const adminWork = () =>
    ownerDb().workItem.findMany({
      where: { assigneeId: admin.id, kind: 'reviewer_cleanup_failed', doneAt: null },
    })
  const failCleanupOnce = () =>
    vi
      .spyOn(t.app.get(ReviewSupport, { strict: false }), 'completeFor')
      .mockRejectedValueOnce(new Error('정리 중 장애'))

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    admin = await createUser({ grants: [{ role: 'admin' }] })
  })
  afterEach(() => vi.restoreAllMocks())

  it('비활성화하면 커밋 뒤 검토자에서 빠지고 남은 사람이 모두 승인했으면 승인된다', async () => {
    const { kim, park, code } = await waitingOnPark()
    await call('patch', `/users/${park.id}`, admin).send({ status: 'inactive' }).expect(204)

    expect(await status(kim, code)).toBe('approved')
    expect(await parkPending(park.id)).toBe(0)
    expect(await ownerDb().auditEntry.count({ where: { action: 'principle.reviewer_removed' } })).toBe(1)
    expect(await adminWork()).toEqual([])
  })

  it('정리가 실패해도 비활성화·세션 폐기는 남고, 요청은 그대로 두고 관리자에게 할 일이 간다', async () => {
    const { kim, park, code } = await waitingOnPark()
    await call('get', '/me', park).expect(200)
    failCleanupOnce()

    await call('patch', `/users/${park.id}`, admin).send({ status: 'inactive' }).expect(204)

    expect((await ownerDb().user.findUniqueOrThrow({ where: { id: park.id } })).status).toBe('inactive')
    expect(await ownerDb().session.count({ where: { userId: park.id, revokedAt: null } })).toBe(0)
    await call('get', '/me', park).expect(401)
    expect(
      await ownerDb().auditEntry.count({ where: { action: 'user.status_changed', targetId: park.id } }),
    ).toBe(1)
    // 검토자 제거까지 쓴 뒤 실패했어도 그 요청의 정리는 통째로 롤백되어 손대지 않은 채 남는다
    expect(await status(kim, code)).toBe('in_review')
    expect(await parkPending(park.id)).toBe(1)
    expect(await ownerDb().auditEntry.count({ where: { action: 'principle.reviewer_removed' } })).toBe(0)
    expect(await adminWork()).toMatchObject([
      {
        reason: expect.stringContaining('비활성화') as unknown,
        sourceArtifactId: expect.any(String) as unknown,
      },
    ])
    expect(
      await ownerDb().notification.findMany({
        where: { recipientId: admin.id, kind: 'reviewer_cleanup_failed' },
      }),
    ).toMatchObject([
      { title: `${code}@v1 검토자를 직접 정리해 주세요`, link: expect.stringContaining(code) as unknown },
    ])
  })

  it('역할 회수도 같은 경로: 정리가 실패해도 회수는 남고 관리자에게 할 일이 간다', async () => {
    const { kim, park, code } = await waitingOnPark()
    const role = await ownerDb().roleAssignment.findFirstOrThrow({
      where: { userId: park.id, revokedAt: null },
    })
    failCleanupOnce()

    await call('delete', `/users/${park.id}/roles/${role.id}`, admin).expect(204)

    expect(
      (await ownerDb().roleAssignment.findUniqueOrThrow({ where: { id: role.id } })).revokedAt,
    ).not.toBeNull()
    expect(await status(kim, code)).toBe('in_review')
    expect(await parkPending(park.id)).toBe(1)
    expect(await adminWork()).toMatchObject([{ reason: expect.stringContaining('역할 회수') as unknown }])
  })
})
