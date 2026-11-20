import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import {
  backdateCodes,
  cookieFrom,
  lastSms,
  post,
  signupAndLogin,
  signupBody,
  signupCodes,
  TEST_PHONE_E164,
} from '../support/auth-flow.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser } from '../support/session.js'

const actions = async () =>
  (await ownerDb().auditEntry.findMany({ orderBy: { id: 'asc' } })).map((a) => a.action)

describe('인증 API (US1)', () => {
  let t: TestApp
  beforeAll(async () => {
    t = await createTestApp()
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  describe('가입', () => {
    it('회사 도메인이 아니면 코드를 보내지 않고 감사 기록을 남긴다', async () => {
      const res = await post(t, '/auth/signup/code', signupBody('kim@gmail.com')).expect(403)
      expect(res.body).toMatchObject({ type: '/problems/domain-not-allowed', status: 403 })
      expect(res.headers['content-type']).toContain('application/problem+json')
      expect(await ownerDb().capturedMail.count()).toBe(0)
      expect(await actions()).toEqual(['auth.code.rejected'])
    })

    it('코드를 확인하면 역할 미지정 사용자로 가입·로그인된다', async () => {
      const sent = await post(t, '/auth/signup/code', signupBody('Kim@Example.com')).expect(202)
      const challenge = cookieFrom(sent, 'tig_challenge')
      expect(challenge).not.toBeNull()
      expect(String(sent.headers['set-cookie'])).toContain('HttpOnly')

      const verified = await post(
        t,
        '/auth/signup/verify',
        { email: 'kim@example.com', ...(await signupCodes('kim@example.com')) },
        [challenge],
      ).expect(201)
      const session = cookieFrom(verified, 'tig_session')
      expect(session).not.toBeNull()
      expect(verified.body).toMatchObject({
        email: 'kim@example.com',
        name: '김아키',
        unassigned: true,
        roles: [],
        permissions: [],
      })

      const me = await t
        .http()
        .get('/api/v1/me')
        .set('Cookie', session ?? '')
        .expect(200)
      expect(me.body).toMatchObject({
        team: { code: 'DTI', name: 'TI팀', orgUnit: { code: 'DIT', name: 'DX컨설팅담당' } },
        jobTitle: 'TA',
      })
      expect(await actions()).toEqual([
        'auth.code.sent',
        'user.created',
        'auth.signup.completed',
        'auth.login.succeeded',
      ])
      expect(
        await ownerDb().authIdentity.count({ where: { provider: 'email_code', subject: 'kim@example.com' } }),
      ).toBe(1)
    })

    it('이미 가입한 이메일은 409로 안내한다', async () => {
      await createUser({ email: 'dup@example.com', withSession: false })
      const res = await post(t, '/auth/signup/code', signupBody('dup@example.com')).expect(409)
      expect(res.body).toMatchObject({ type: '/problems/already-registered' })
    })

    it('부트스트랩 관리자 이메일은 가입 시 관리자 역할을 받는다', async () => {
      const { session } = await signupAndLogin(t, 'boot@example.com')
      const me = await t.http().get('/api/v1/me').set('Cookie', session).expect(200)
      expect(me.body).toMatchObject({ unassigned: false, roles: [{ role: 'admin', division: null }] })
      expect((me.body as { permissions: string[] }).permissions).toEqual([
        'users.manage',
        'taxonomy.manage',
        'audit.read',
      ])
    })

    it('직무 없이도 가입할 수 있다', async () => {
      const body = { ...signupBody('nojob@example.com'), jobTitle: undefined }
      const sent = await post(t, '/auth/signup/code', body).expect(202)
      const verified = await post(
        t,
        '/auth/signup/verify',
        { email: 'nojob@example.com', ...(await signupCodes('nojob@example.com')) },
        [cookieFrom(sent, 'tig_challenge')],
      ).expect(201)
      expect(verified.body).toMatchObject({ jobTitle: null, team: { code: 'DTI' } })
    })

    it('없는 팀 코드는 코드를 보내지 않고 거부한다', async () => {
      const res = await post(t, '/auth/signup/code', {
        ...signupBody('team@example.com'),
        teamCode: 'ZZZ',
      }).expect(400)
      expect((res.body as { errors: { field: string }[] }).errors).toEqual([
        { field: 'teamCode', message: '존재하지 않는 팀입니다' },
      ])
      expect(await ownerDb().capturedMail.count()).toBe(0)
    })

    it('가입 화면용 담당·팀 목록을 준다', async () => {
      const res = await t.http().get('/api/v1/org').expect(200)
      const units = res.body as { code: string; teams: { code: string }[] }[]
      expect(units.map((u) => u.code)).toEqual(['DAA', 'DMT', 'DFM', 'DIT'])
      expect(units.find((u) => u.code === 'DIT')?.teams.map((t) => t.code)).toEqual([
        'DCS',
        'DCL',
        'DFC',
        'DTI',
      ])
    })

    it('정의되지 않은 필드와 잘못된 형식은 400과 필드 오류를 준다', async () => {
      const res = await post(t, '/auth/signup/code', {
        ...signupBody('a@example.com'),
        role: 'admin',
        teamCode: 'xx',
      }).expect(400)
      const fields = (res.body as { errors: { field: string }[] }).errors.map((e) => e.field)
      expect(fields).toEqual(expect.arrayContaining(['role', 'teamCode']))
    })
  })

  describe('문자 인증 (ADR-0013)', () => {
    it('가입하면 이메일과 문자로 코드를 하나씩 보내고, 번호는 암호문으로만 저장한다', async () => {
      const sent = await post(t, '/auth/signup/code', signupBody('sms@example.com')).expect(202)
      expect(sent.body).toEqual({ sentTo: '010-****-5678' })
      const messages = await ownerDb().capturedMail.findMany({ orderBy: { createdAt: 'asc' } })
      expect(messages.map((m) => [m.channel, m.to])).toEqual([
        ['email', 'sms@example.com'],
        ['sms', TEST_PHONE_E164],
      ])
      await post(
        t,
        '/auth/signup/verify',
        { email: 'sms@example.com', ...(await signupCodes('sms@example.com')) },
        [cookieFrom(sent, 'tig_challenge')],
      ).expect(201)
      const [row] = await ownerDb().$queryRaw<{ cipher: string; last4: string }[]>`
        SELECT encode(phone_cipher, 'escape') AS cipher, phone_last4 AS last4 FROM app_user WHERE email = 'sms@example.com'`
      expect(row?.cipher).not.toContain('1012345678')
      expect(row?.last4).toBe('5678')
    })

    it('문자 코드를 틀려도 이메일 코드는 버려지지 않는다', async () => {
      const sent = await post(t, '/auth/signup/code', signupBody('retry@example.com')).expect(202)
      const challenge = cookieFrom(sent, 'tig_challenge')
      const codes = await signupCodes('retry@example.com')
      const wrong = codes.smsCode === '000000' ? '111111' : '000000'
      const failed = await post(
        t,
        '/auth/signup/verify',
        { email: 'retry@example.com', ...codes, smsCode: wrong },
        [challenge],
      ).expect(400)
      expect((failed.body as { errors: { field: string }[] }).errors[0]?.field).toBe('smsCode')
      await post(t, '/auth/signup/verify', { email: 'retry@example.com', ...codes }, [challenge]).expect(201)
    })

    it('로그인은 등록된 번호로 문자만 보내고 가린 번호를 알려 준다', async () => {
      await createUser({ email: 'login-sms@example.com', phone: '+821099998888', withSession: false })
      const res = await post(t, '/auth/login/code', { email: 'login-sms@example.com' }).expect(202)
      expect(res.body).toEqual({ sentTo: '010-****-8888' })
      const messages = await ownerDb().capturedMail.findMany()
      expect(messages.map((m) => [m.channel, m.to])).toEqual([['sms', '+821099998888']])
    })

    it('휴대폰 번호 형식이 아니면 코드를 보내지 않는다', async () => {
      const res = await post(t, '/auth/signup/code', {
        ...signupBody('badphone@example.com'),
        phone: '02-123-4567',
      }).expect(400)
      expect((res.body as { errors: { field: string }[] }).errors[0]?.field).toBe('phone')
      expect(await ownerDb().capturedMail.count()).toBe(0)
    })

    it('번호가 없는 기존 사용자는 관리자 문의로 안내한다', async () => {
      const user = await createUser({ email: 'legacy@example.com', withSession: false })
      await ownerDb().user.update({ where: { id: user.id }, data: { phoneCipher: new Uint8Array() } })
      const res = await post(t, '/auth/login/code', { email: 'legacy@example.com' }).expect(409)
      expect(res.body).toMatchObject({ type: '/problems/phone-missing' })
    })
  })

  describe('로그인 코드', () => {
    it('가입하지 않은 이메일은 404, 비활성 사용자는 403', async () => {
      await post(t, '/auth/login/code', { email: 'none@example.com' }).expect(404)
      const user = await createUser({ email: 'off@example.com', withSession: false })
      await ownerDb().user.update({ where: { id: user.id }, data: { status: 'inactive' } })
      const res = await post(t, '/auth/login/code', { email: 'off@example.com' }).expect(403)
      expect(res.body).toMatchObject({ type: '/problems/user-inactive' })
    })

    it('같은 이메일은 1분에 1회만 보내고 Retry-After를 준다', async () => {
      await createUser({ email: 'rl@example.com', withSession: false })
      await post(t, '/auth/login/code', { email: 'rl@example.com' }).expect(202)
      const res = await post(t, '/auth/login/code', { email: 'rl@example.com' }).expect(429)
      expect(res.headers['retry-after']).toBe('60')
    })

    it('같은 이메일은 1시간에 5회까지만 보낸다', async () => {
      await createUser({ email: 'rh@example.com', withSession: false })
      for (let i = 0; i < 5; i += 1) {
        await post(t, '/auth/login/code', { email: 'rh@example.com' }).expect(202)
        await backdateCodes('rh@example.com', 2 * 60_000)
      }
      await post(t, '/auth/login/code', { email: 'rh@example.com' }).expect(429)
    })

    it('같은 접속 주소는 1시간에 20회까지만 보낸다', async () => {
      for (let i = 0; i < 21; i += 1) await createUser({ email: `ip${i}@example.com`, withSession: false })
      const fromIp = (email: string) =>
        t
          .http()
          .post('/api/v1/auth/login/code')
          .set('Origin', TEST_ORIGIN)
          .set('x-internal-proxy-secret', 'test-proxy-secret-0001')
          .set('x-client-ip', '10.9.9.9')
          .send({ email })
      for (let i = 0; i < 20; i += 1) await fromIp(`ip${i}@example.com`).expect(202)
      await fromIp('ip20@example.com').expect(429)
    })
  })

  describe('코드 확인', () => {
    async function requestLogin(email: string) {
      const sent = await post(t, '/auth/login/code', { email }).expect(202)
      return { challenge: cookieFrom(sent, 'tig_challenge'), code: await lastSms() }
    }

    it('챌린지 쿠키가 없거나 다르면 거부한다(FR-002d)', async () => {
      await createUser({ email: 'c@example.com', withSession: false })
      const { code } = await requestLogin('c@example.com')
      await post(t, '/auth/login/verify', { email: 'c@example.com', code }).expect(400)
      await post(t, '/auth/login/verify', { email: 'c@example.com', code }, [
        'tig_challenge=' + 'x'.repeat(43),
      ]).expect(400)
    })

    it('한 번 쓴 코드는 다시 쓸 수 없다', async () => {
      await createUser({ email: 'r@example.com', withSession: false })
      const { challenge, code } = await requestLogin('r@example.com')
      const ok = await post(t, '/auth/login/verify', { email: 'r@example.com', code }, [challenge]).expect(
        200,
      )
      expect(cookieFrom(ok, 'tig_session')).not.toBeNull()
      await post(t, '/auth/login/verify', { email: 'r@example.com', code }, [challenge]).expect(400)
    })

    it('5회 틀리면 맞는 코드도 거부한다', async () => {
      await createUser({ email: 'w@example.com', withSession: false })
      const { challenge, code } = await requestLogin('w@example.com')
      const wrong = code === '000000' ? '111111' : '000000'
      for (let i = 0; i < 5; i += 1)
        await post(t, '/auth/login/verify', { email: 'w@example.com', code: wrong }, [challenge]).expect(400)
      const res = await post(t, '/auth/login/verify', { email: 'w@example.com', code }, [challenge]).expect(
        400,
      )
      expect(res.body).toMatchObject({ type: '/problems/invalid-code' })
      expect((await actions()).filter((a) => a === 'auth.login.failed')).toHaveLength(6)
    })

    it('10분이 지난 코드는 거부한다', async () => {
      await createUser({ email: 'e@example.com', withSession: false })
      const { challenge, code } = await requestLogin('e@example.com')
      await ownerDb().verificationCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
      await post(t, '/auth/login/verify', { email: 'e@example.com', code }, [challenge]).expect(400)
    })

    it('다른 브라우저의 요청과 실패는 먼저 요청한 코드에 영향이 없다(FR-002d)', async () => {
      await createUser({ email: 'v@example.com', withSession: false })
      const a = await requestLogin('v@example.com')
      await backdateCodes('v@example.com', 2 * 60_000)
      const b = await requestLogin('v@example.com')
      const wrong = a.code === '000000' ? '111111' : '000000'
      for (let i = 0; i < 5; i += 1)
        await post(t, '/auth/login/verify', { email: 'v@example.com', code: wrong }, [b.challenge]).expect(
          400,
        )
      await post(t, '/auth/login/verify', { email: 'v@example.com', code: a.code }, [a.challenge]).expect(200)
    })

    it('같은 브라우저에서 다시 요청하면 이전 코드는 무효가 된다', async () => {
      await createUser({ email: 's@example.com', withSession: false })
      const first = await requestLogin('s@example.com')
      await backdateCodes('s@example.com', 2 * 60_000)
      const again = await post(t, '/auth/login/code', { email: 's@example.com' }, [first.challenge]).expect(
        202,
      )
      expect(cookieFrom(again, 'tig_challenge')).toBe(first.challenge)
      const second = await lastSms()
      if (second !== first.code)
        await post(t, '/auth/login/verify', { email: 's@example.com', code: first.code }, [
          first.challenge,
        ]).expect(400)
      await post(t, '/auth/login/verify', { email: 's@example.com', code: second }, [first.challenge]).expect(
        200,
      )
    })
  })

  describe('세션', () => {
    it('로그아웃하면 세션이 끊기고 감사 기록이 남는다', async () => {
      const { session } = await signupAndLogin(t, 'lo@example.com')
      await post(t, '/auth/logout', {}, [session]).expect(204)
      await t.http().get('/api/v1/me').set('Cookie', session).expect(401)
      expect(await actions()).toContain('auth.logout')
    })

    it('2시간 무활동이나 12시간 경과 뒤에는 401', async () => {
      const idle = await createUser()
      await ownerDb().session.updateMany({
        where: { userId: idle.id },
        data: { lastSeenAt: new Date(Date.now() - 2 * 3600_000) },
      })
      await t.http().get('/api/v1/me').set('Cookie', idle.cookie).expect(401)

      const old = await createUser()
      await ownerDb().session.updateMany({
        where: { userId: old.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      })
      await t.http().get('/api/v1/me').set('Cookie', old.cookie).expect(401)
    })

    it('자동 요청(x-passive)은 활동 시각을 갱신하지 않는다', async () => {
      const user = await createUser()
      const tenMinutesAgo = new Date(Date.now() - 10 * 60_000)
      await ownerDb().session.updateMany({ where: { userId: user.id }, data: { lastSeenAt: tenMinutesAgo } })
      await t.http().get('/api/v1/me').set('Cookie', user.cookie).set('x-passive', '1').expect(200)
      const passive = await ownerDb().session.findFirstOrThrow({ where: { userId: user.id } })
      expect(passive.lastSeenAt.getTime()).toBe(tenMinutesAgo.getTime())
      await t.http().get('/api/v1/me').set('Cookie', user.cookie).expect(200)
      const active = await ownerDb().session.findFirstOrThrow({ where: { userId: user.id } })
      expect(active.lastSeenAt.getTime()).toBeGreaterThan(tenMinutesAgo.getTime())
    })

    it('비활성 사용자의 세션은 401', async () => {
      const user = await createUser()
      await ownerDb().user.update({ where: { id: user.id }, data: { status: 'inactive' } })
      await t.http().get('/api/v1/me').set('Cookie', user.cookie).expect(401)
    })

    it('허용되지 않은 출처의 상태 변경 요청은 403', async () => {
      const user = await createUser()
      await t
        .http()
        .post('/api/v1/auth/logout')
        .set('Origin', 'https://evil.example')
        .set('Cookie', user.cookie)
        .expect(403)
    })
  })
})
