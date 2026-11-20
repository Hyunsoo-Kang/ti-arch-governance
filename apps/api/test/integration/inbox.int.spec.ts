import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { draft, kernelOf, subjectOf } from '../support/artifacts.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

describe('할 일·알림 (US5)', () => {
  let t: TestApp
  const req = (method: 'get' | 'post' | 'patch', path: string, user: TestUser) =>
    t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', user.cookie)

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('본인 할 일만 보고 원천 산출물 인용과 이동 경로를 준다, 부문으로 거른다', async () => {
    const me = await createUser({ grants: [{ role: 'architect', area: 'AA', division: 'FIN' }] })
    const other = await createUser()
    const { code } = await kernelOf(t).create(
      await subjectOf(t, me.id),
      draft({ type: 'ADR', divisionCode: 'FIN' }),
    )
    const artifact = await ownerDb().artifact.findUniqueOrThrow({ where: { code } })
    const item = await ownerDb().workItem.create({
      data: { assigneeId: me.id, kind: 'needs_review', reason: '상위 개정', sourceArtifactId: artifact.id },
    })
    await ownerDb().notification.create({
      data: {
        recipientId: me.id,
        kind: 'needs_review',
        title: '재검토',
        link: `/artifacts/${code}`,
        workItemId: item.id,
      },
    })
    await ownerDb().workItem.create({
      data: { assigneeId: other.id, kind: 'role_request', reason: '남의 것' },
    })
    await ownerDb().workItem.create({
      data: { assigneeId: me.id, kind: 'role_request', reason: '끝난 것', doneAt: new Date() },
    })

    const open = await req('get', '/inbox/work-items', me).expect(200)
    expect(open.body).toEqual({
      items: [
        expect.objectContaining({
          id: item.id,
          reason: '상위 개정',
          source: `${code}@v1`,
          link: `/artifacts/${code}`,
          doneAt: null,
        }),
      ],
      nextCursor: null,
    })
    expect((await req('get', '/inbox/work-items?done=true', me).expect(200)).body).toMatchObject({
      items: [{ reason: '끝난 것' }],
    })
    expect((await req('get', '/inbox/work-items?divisionCode=AIR', me).expect(200)).body).toMatchObject({
      items: [],
    })
    expect((await req('get', '/inbox/work-items?divisionCode=FIN', me).expect(200)).body).toMatchObject({
      items: [{ id: item.id }],
    })
  })

  it('알림은 읽지 않은 수를 주고 골라서·전부 읽음 처리하며 자동 갱신은 활동으로 치지 않는다', async () => {
    const me = await createUser()
    const other = await createUser()
    const make = (recipientId: string, title: string) =>
      ownerDb().notification.create({ data: { recipientId, kind: 'info', title, link: '/' } })
    const first = await make(me.id, '첫째')
    await make(me.id, '둘째')
    await make(other.id, '남의 알림')

    const list = await req('get', '/inbox/notifications', me).set('x-passive', '1').expect(200)
    expect(list.body).toMatchObject({ unreadCount: 2, items: [{ title: '둘째' }, { title: '첫째' }] })
    await req('post', '/inbox/notifications/read', me)
      .send({ ids: [first.id] })
      .expect(204)
    expect((await req('get', '/inbox/notifications?unread=true', me).expect(200)).body).toMatchObject({
      unreadCount: 1,
      items: [{ title: '둘째', readAt: null }],
    })
    await req('post', '/inbox/notifications/read', me).send({}).expect(400)
    await req('post', '/inbox/notifications/read', me).send({ all: true }).expect(204)
    expect((await req('get', '/inbox/notifications', me).expect(200)).body).toMatchObject({ unreadCount: 0 })
    expect(await ownerDb().notification.count({ where: { recipientId: other.id, readAt: null } })).toBe(1)
  })

  it('테마를 저장하면 다음 /me에 반영된다', async () => {
    const me = await createUser()
    await req('patch', '/me/preferences', me).send({ theme: 'dark' }).expect(204)
    expect((await req('get', '/me', me).expect(200)).body).toMatchObject({ theme: 'dark' })
  })
})
