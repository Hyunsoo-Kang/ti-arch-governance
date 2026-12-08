import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import {
  cookieFrom,
  lastSms,
  post,
  profile,
  requestSignupCodes,
  signupAndLogin,
} from '../support/auth-flow.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser, type TestUser } from '../support/session.js'

type Method = 'get' | 'post' | 'patch' | 'delete'

describe('사용자 관리 API (US2)', () => {
  let t: TestApp
  let admin: TestUser
  const call = (method: Method, path: string, cookie: string, body?: object) => {
    const req = t.http()[method](`/api/v1${path}`).set('Origin', TEST_ORIGIN).set('Cookie', cookie)
    return body ? req.send(body) : req
  }
  const audit = async (action: string) =>
    ownerDb().auditEntry.findMany({ where: { action }, orderBy: { id: 'asc' } })

  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(async () => {
    await resetDatabase()
    admin = await createUser({ email: 'admin@example.com', grants: [{ role: 'admin' }] })
  })

  it('본인 테마를 저장하면 /me에 반영된다', async () => {
    const user = await createUser()
    await call('patch', '/me/preferences', user.cookie, { theme: 'dark' }).expect(204)
    expect((await call('get', '/me', user.cookie).expect(200)).body).toMatchObject({ theme: 'dark' })
    await call('patch', '/me/preferences', user.cookie, { theme: 'neon' }).expect(400)
  })

  it('관리자가 아니면 사용자 관리와 비상 코드를 쓸 수 없다', async () => {
    const user = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    await call('get', '/users', user.cookie).expect(403)
    await call('get', `/users/${admin.id}`, user.cookie).expect(403)
    await call('post', `/users/${admin.id}/roles`, user.cookie, { role: 'admin' }).expect(403)
    await call('post', '/admin/emergency-codes', user.cookie, { email: 'a@example.com' }).expect(403)
  })

  it('목록은 검색·역할 미지정·상태로 거르고 페이지 번호로 넘긴다', async () => {
    await createUser({ email: 'kim@example.com', name: '김미지정' })
    await createUser({
      email: 'lee@example.com',
      name: '이영업',
      grants: [{ role: 'sales', division: 'AIR' }],
    })
    const off = await createUser({ email: 'park@example.com', name: '박비활성' })
    await ownerDb().user.update({ where: { id: off.id }, data: { status: 'inactive' } })

    const unassigned = await call('get', '/users?unassigned=true', admin.cookie).expect(200)
    expect((unassigned.body as { items: { email: string }[] }).items.map((u) => u.email)).toEqual([
      'park@example.com',
      'kim@example.com',
    ])
    const search = await call('get', `/users?q=${encodeURIComponent('영업')}`, admin.cookie).expect(200)
    expect(search.body).toMatchObject({ items: [{ email: 'lee@example.com', unassigned: false }], total: 1 })
    const inactive = await call('get', '/users?status=inactive', admin.cookie).expect(200)
    expect((inactive.body as { items: unknown[] }).items).toHaveLength(1)

    const first = await call('get', '/users?limit=3', admin.cookie).expect(200)
    expect(first.body).toMatchObject({ total: 4, page: 1, limit: 3 })
    expect((first.body as { items: unknown[] }).items).toHaveLength(3)
    const second = await call('get', '/users?limit=3&page=2', admin.cookie).expect(200)
    expect(second.body).toMatchObject({ items: [{ email: 'admin@example.com' }], total: 4, page: 2 })
    await call('get', '/users?page=0', admin.cookie).expect(400)
    await call('get', '/users?limit=0', admin.cookie).expect(400)
  })

  it('역할을 부여하면 다음 요청부터 권한이 바뀌고 회수하면 행이 남는다(SC-003)', async () => {
    const user = await createUser({ email: 'grant@example.com' })
    expect((await call('get', '/me', user.cookie).expect(200)).body).toMatchObject({ unassigned: true })

    const granted = await call('post', `/users/${user.id}/roles`, admin.cookie, { role: 'admin' }).expect(201)
    const assignmentId = (granted.body as { id: string }).id
    expect(granted.body).toMatchObject({ role: 'admin', architectArea: null, division: null })
    const me = await call('get', '/me', user.cookie).expect(200)
    expect(me.body).toMatchObject({
      unassigned: false,
      permissions: [
        'users.manage',
        'taxonomy.manage',
        'audit.read',
        'technology.create',
        'principle.create',
        'baseline.create',
        'adr.create',
        'review.create',
        'review.gate.manage',
        'review.template.edit',
        'compliance.campaign.manage',
        'compliance.template.edit',
        'compliance.adhoc',
        'project.manage',
        'ai.manage',
        'advisor.gaps.read',
      ],
    })
    await call('get', '/users', user.cookie).expect(200)

    await call('delete', `/users/${user.id}/roles/${assignmentId}`, admin.cookie).expect(204)
    await call('get', '/users', user.cookie).expect(403)
    const row = await ownerDb().roleAssignment.findUniqueOrThrow({ where: { id: assignmentId } })
    expect(row).toMatchObject({ revokedBy: admin.id })
    expect(row.revokedAt).toBeInstanceOf(Date)
    await call('delete', `/users/${user.id}/roles/${assignmentId}`, admin.cookie).expect(404)
  })

  it('부여 규칙 위반은 400, 같은 부여는 409', async () => {
    const user = await createUser()
    const res = await call('post', `/users/${user.id}/roles`, admin.cookie, {
      role: 'architect',
      divisionCode: 'FIN',
    }).expect(400)
    expect(res.body).toMatchObject({ errors: [{ field: 'architectArea' }] })
    await call('post', `/users/${user.id}/roles`, admin.cookie, {
      role: 'auditor',
      divisionCode: 'FIN',
    }).expect(400)
    await call('post', `/users/${user.id}/roles`, admin.cookie, { role: 'sales' }).expect(400)
    await call('post', `/users/${user.id}/roles`, admin.cookie, { role: 'boss' }).expect(400)

    const grant = { role: 'architect', architectArea: 'DA', divisionCode: 'LOG' }
    const ok = await call('post', `/users/${user.id}/roles`, admin.cookie, grant).expect(201)
    expect(ok.body).toMatchObject({ role: 'architect', architectArea: 'DA', division: { code: 'LOG' } })
    const dup = await call('post', `/users/${user.id}/roles`, admin.cookie, grant).expect(409)
    expect(dup.body).toMatchObject({ type: '/problems/role-duplicate' })
    await call('post', `/users/${user.id}/roles`, admin.cookie, { ...grant, architectArea: 'AA' }).expect(201)
    await call('post', '/users/00000000-0000-0000-0000-000000000001/roles', admin.cookie, grant).expect(404)
  })

  it('마지막 관리자는 회수·비활성화할 수 없다(409)', async () => {
    const row = await ownerDb().roleAssignment.findFirstOrThrow({ where: { userId: admin.id } })
    const revoke = await call('delete', `/users/${admin.id}/roles/${row.id}`, admin.cookie).expect(409)
    expect(revoke.body).toMatchObject({ type: '/problems/last-admin' })
    await call('patch', `/users/${admin.id}`, admin.cookie, { status: 'inactive' }).expect(409)

    const second = await createUser({ grants: [{ role: 'admin' }] })
    await call('patch', `/users/${second.id}`, admin.cookie, { status: 'inactive' }).expect(204)
    await call('delete', `/users/${admin.id}/roles/${row.id}`, admin.cookie).expect(409)
  })

  it('비활성화하면 기존 세션이 바로 끊기고 다시 활성화할 수 있다', async () => {
    const user = await createUser({ grants: [{ role: 'sales', division: 'FIN' }] })
    await call('get', '/me', user.cookie).expect(200)
    await call('patch', `/users/${user.id}`, admin.cookie, { status: 'inactive' }).expect(204)
    await call('get', '/me', user.cookie).expect(401)
    expect(await ownerDb().session.count({ where: { userId: user.id, revokedAt: null } })).toBe(0)
    await call('patch', `/users/${user.id}`, admin.cookie, { status: 'active' }).expect(204)
    expect((await call('get', `/users/${user.id}`, admin.cookie).expect(200)).body).toMatchObject({
      status: 'active',
      roles: [{ role: 'sales', division: { code: 'FIN' } }],
    })
  })

  it('권한 변경은 전/후를 감사 기록에 남긴다', async () => {
    const user = await createUser()
    const granted = await call('post', `/users/${user.id}/roles`, admin.cookie, {
      role: 'delivery',
      divisionCode: 'MOB',
    }).expect(201)
    await call(
      'delete',
      `/users/${user.id}/roles/${(granted.body as { id: string }).id}`,
      admin.cookie,
    ).expect(204)
    await call('patch', `/users/${user.id}`, admin.cookie, { status: 'inactive' }).expect(204)

    const delivery = { role: 'delivery', architectArea: null, divisionCode: 'MOB' }
    expect(await audit('role.granted')).toMatchObject([
      { actorId: admin.id, targetId: user.id, before: { roles: [] }, after: { roles: [delivery] } },
    ])
    expect(await audit('role.revoked')).toMatchObject([
      { actorId: admin.id, before: { roles: [delivery] }, after: { roles: [] } },
    ])
    expect(await audit('user.status_changed')).toMatchObject([
      { actorId: admin.id, before: { status: 'active' }, after: { status: 'inactive' } },
    ])
  })

  it('가입하면 활성 관리자 전원에게 할 일·알림이 가고 역할을 주면 할 일이 끝난다(FR-010)', async () => {
    const second = await createUser({ grants: [{ role: 'admin' }] })
    const retired = await createUser({ grants: [{ role: 'admin' }] })
    await ownerDb().user.update({ where: { id: retired.id }, data: { status: 'inactive' } })

    const { userId } = await signupAndLogin(t, 'newbie@example.com')
    const items = await ownerDb().workItem.findMany({ where: { kind: 'role_request' } })
    expect(items.map((i) => i.assigneeId).sort()).toEqual([admin.id, second.id].sort())
    const notes = await ownerDb().notification.findMany({ where: { kind: 'role_request' } })
    expect(notes).toHaveLength(2)
    expect(notes[0]).toMatchObject({ link: `/admin/users/${userId}` })

    await call('post', `/users/${userId}/roles`, admin.cookie, { role: 'sales', divisionCode: 'FIN' }).expect(
      201,
    )
    expect(await ownerDb().workItem.count({ where: { kind: 'role_request', doneAt: null } })).toBe(0)
  })

  it('부트스트랩 관리자 가입은 역할 요청을 만들지 않는다', async () => {
    await signupAndLogin(t, 'boot@example.com')
    expect(await ownerDb().workItem.count()).toBe(0)
  })

  describe('비상 코드 (FR-002e)', () => {
    it('유효한 요청이 없으면 409', async () => {
      const res = await call('post', '/admin/emergency-codes', admin.cookie, {
        email: 'nobody@example.com',
      }).expect(409)
      expect(res.body).toMatchObject({ type: '/problems/no-active-challenge' })
    })

    it('잠긴 로그인 요청에 새 코드를 설정해 같은 챌린지에서만 로그인되고 감사에 코드는 남지 않는다', async () => {
      await createUser({ email: 'locked@example.com', withSession: false })
      const sent = await post(t, '/auth/login/code', { email: 'locked@example.com' }).expect(202)
      const challenge = cookieFrom(sent, 'tig_challenge')
      const original = await lastSms()
      const wrong = original === '000000' ? '111111' : '000000'
      for (let i = 0; i < 5; i++) {
        await post(t, '/auth/login/verify', { email: 'locked@example.com', code: wrong }, [challenge]).expect(
          400,
        )
      }

      const issued = await call('post', '/admin/emergency-codes', admin.cookie, {
        email: 'Locked@Example.com',
      }).expect(201)
      const { code, expiresAt, purpose } = issued.body as { code: string; expiresAt: string; purpose: string }
      expect(code).toMatch(/^\d{6}$/)
      expect(purpose).toBe('login')
      expect(new Date(expiresAt).getTime() - Date.now()).toBeGreaterThan(29 * 60 * 1000)

      await post(t, '/auth/login/verify', { email: 'locked@example.com', code }, [
        'tig_challenge=' + 'y'.repeat(43),
      ]).expect(400)
      await post(t, '/auth/login/verify', { email: 'locked@example.com', code }, [challenge]).expect(200)

      const [entry] = await audit('auth.code.issued_by_admin')
      expect(entry).toMatchObject({ actorId: admin.id, actorEmail: 'locked@example.com' })
      expect(JSON.stringify([entry?.before, entry?.after])).not.toContain(code)
    })

    it('가입 요청에도 이메일·문자 모두 같은 코드로 가입할 수 있다', async () => {
      const email = 'help@example.com'
      const { challenge } = await requestSignupCodes(t, email)
      const { code } = (await call('post', '/admin/emergency-codes', admin.cookie, { email }).expect(201))
        .body as { code: string }
      await post(t, '/auth/signup/verify', { email, emailCode: code, smsCode: code, ...profile }, [
        challenge,
      ]).expect(201)
    })
  })
})
