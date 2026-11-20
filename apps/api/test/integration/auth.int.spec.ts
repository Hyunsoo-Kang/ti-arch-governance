import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import {
  backdateCodes,
  cookieFrom,
  lastSms,
  post,
  profile,
  requestSignupCodes,
  signupAndLogin,
  signupCodes,
  TEST_PHONE,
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
      const res = await post(t, '/auth/signup/email-code', { email: 'kim@gmail.com' }).expect(403)
      expect(res.body).toMatchObject({ type: '/problems/domain-not-allowed', status: 403 })
      expect(res.headers['content-type']).toContain('application/problem+json')
      await post(t, '/auth/signup/sms-code', { email: 'kim@gmail.com', phone: TEST_PHONE }).expect(403)
      expect(await ownerDb().capturedMail.count()).toBe(0)
      expect(await actions()).toEqual(['auth.code.rejected', 'auth.code.rejected'])
    })

    it('이메일·문자 코드를 각각 받아 확인하면 역할 미지정 사용자로 가입·로그인된다', async () => {
      const emailSent = await post(t, '/auth/signup/email-code', { email: 'Kim@Example.com' }).expect(202)
      expect(emailSent.body).toEqual({ sentTo: 'kim@example.com', channel: 'email', simulated: false })
      const challenge = cookieFrom(emailSent, 'tig_challenge')
      expect(String(emailSent.headers['set-cookie'])).toContain('HttpOnly')
      const smsSent = await post(
        t,
        '/auth/signup/sms-code',
        { email: 'kim@example.com', phone: TEST_PHONE },
        [challenge],
      ).expect(202)
      expect(smsSent.body).toEqual({ sentTo: '010-****-5678', channel: 'sms', simulated: false })
      expect(cookieFrom(smsSent, 'tig_challenge')).toBe(challenge)

      const codes = await signupCodes('kim@example.com')
      await post(
        t,
        '/auth/signup/check',
        { email: 'kim@example.com', channel: 'email', code: codes.emailCode },
        [challenge],
      ).expect(204)
      await post(t, '/auth/signup/check', { email: 'kim@example.com', channel: 'sms', code: codes.smsCode }, [
        challenge,
      ]).expect(204)

      const verified = await post(
        t,
        '/auth/signup/verify',
        { email: 'kim@example.com', ...codes, ...profile },
        [challenge],
      ).expect(201)
      const session = cookieFrom(verified, 'tig_session')
      expect(verified.body).toMatchObject({
        email: 'kim@example.com',
        name: '김아키',
        phone: '010-****-5678',
        unassigned: true,
        roles: [],
        permissions: [],
      })
      const me = await t
        .http()
        .get('/api/v1/me')
        .set('Cookie', session ?? '')
        .expect(200)
      expect(me.body).toMatchObject({ team: { code: 'DTI', orgUnit: { code: 'DIT' } }, jobTitle: 'TA' })
      expect(await actions()).toEqual([
        'auth.code.sent',
        'auth.code.sent',
        'user.created',
        'auth.signup.completed',
        'auth.login.succeeded',
      ])
    })

    it('틀린 코드는 즉시 확인에서 거부하고 시도 횟수를 센다', async () => {
      const { challenge } = await requestSignupCodes(t, 'check@example.com')
      const { smsCode } = await signupCodes('check@example.com')
      const wrong = smsCode === '000000' ? '111111' : '000000'
      const res = await post(
        t,
        '/auth/signup/check',
        { email: 'check@example.com', channel: 'sms', code: wrong },
        [challenge],
      ).expect(400)
      expect(res.body).toMatchObject({ type: '/problems/invalid-code' })
      const row = await ownerDb().verificationCode.findFirstOrThrow({
        where: { email: 'check@example.com', channel: 'sms' },
      })
      expect(row.attempts).toBe(1)
    })

    it('확인만 해서는 코드가 사용 처리되지 않는다', async () => {
      const { challenge } = await requestSignupCodes(t, 'twice@example.com')
      const codes = await signupCodes('twice@example.com')
      for (let i = 0; i < 2; i += 1) {
        await post(
          t,
          '/auth/signup/check',
          { email: 'twice@example.com', channel: 'email', code: codes.emailCode },
          [challenge],
        ).expect(204)
      }
      await post(t, '/auth/signup/verify', { email: 'twice@example.com', ...codes, ...profile }, [
        challenge,
      ]).expect(201)
    })

    it('번호는 문자를 보낸 번호로 저장하고 암호문으로만 남긴다', async () => {
      const { challenge } = await requestSignupCodes(t, 'sms@example.com')
      await post(
        t,
        '/auth/signup/verify',
        { email: 'sms@example.com', ...(await signupCodes('sms@example.com')), ...profile },
        [challenge],
      ).expect(201)
      const [row] = await ownerDb().$queryRaw<{ cipher: string; last4: string }[]>`
        SELECT encode(phone_cipher, 'escape') AS cipher, phone_last4 AS last4 FROM app_user WHERE email = 'sms@example.com'`
      expect(row?.cipher).not.toContain('1012345678')
      expect(row?.last4).toBe('5678')
    })

    it('문자 코드를 틀려도 이메일 코드는 버려지지 않는다', async () => {
      const { challenge } = await requestSignupCodes(t, 'retry@example.com')
      const codes = await signupCodes('retry@example.com')
      const wrong = codes.smsCode === '000000' ? '111111' : '000000'
      const failed = await post(
        t,
        '/auth/signup/verify',
        { email: 'retry@example.com', ...codes, smsCode: wrong, ...profile },
        [challenge],
      ).expect(400)
      expect((failed.body as { errors: { field: string }[] }).errors[0]?.field).toBe('smsCode')
      await post(t, '/auth/signup/verify', { email: 'retry@example.com', ...codes, ...profile }, [
        challenge,
      ]).expect(201)
    })

    it('문자를 다시 받아도 이메일 코드는 유지되고 이전 문자 코드만 무효가 된다', async () => {
      const { challenge } = await requestSignupCodes(t, 'again@example.com')
      const first = await signupCodes('again@example.com')
      await backdateCodes('again@example.com', 2 * 60_000)
      await post(t, '/auth/signup/sms-code', { email: 'again@example.com', phone: TEST_PHONE }, [
        challenge,
      ]).expect(202)
      const second = await lastSms(TEST_PHONE_E164)
      if (second !== first.smsCode) {
        await post(
          t,
          '/auth/signup/check',
          { email: 'again@example.com', channel: 'sms', code: first.smsCode },
          [challenge],
        ).expect(400)
      }
      await post(
        t,
        '/auth/signup/verify',
        { email: 'again@example.com', emailCode: first.emailCode, smsCode: second, ...profile },
        [challenge],
      ).expect(201)
    })

    it('이미 가입한 이메일은 409로 안내한다', async () => {
      await createUser({ email: 'dup@example.com', withSession: false })
      const res = await post(t, '/auth/signup/email-code', { email: 'dup@example.com' }).expect(409)
      expect(res.body).toMatchObject({ type: '/problems/already-registered' })
    })

    it('부트스트랩 관리자 이메일은 가입 시 관리자 역할을 받는다', async () => {
      const { session } = await signupAndLogin(t, 'boot@example.com')
      const me = await t.http().get('/api/v1/me').set('Cookie', session).expect(200)
      expect(me.body).toMatchObject({ unassigned: false, roles: [{ role: 'admin', division: null }] })
    })

    it('직무 없이도 가입할 수 있다', async () => {
      const { challenge } = await requestSignupCodes(t, 'nojob@example.com')
      const verified = await post(
        t,
        '/auth/signup/verify',
        {
          email: 'nojob@example.com',
          ...(await signupCodes('nojob@example.com')),
          name: '김',
          teamCode: 'DTI',
        },
        [challenge],
      ).expect(201)
      expect(verified.body).toMatchObject({ jobTitle: null, team: { code: 'DTI' } })
    })

    it('없는 팀 코드는 가입을 거부한다', async () => {
      const { challenge } = await requestSignupCodes(t, 'team@example.com')
      const res = await post(
        t,
        '/auth/signup/verify',
        {
          email: 'team@example.com',
          ...(await signupCodes('team@example.com')),
          ...profile,
          teamCode: 'ZZZ',
        },
        [challenge],
      ).expect(400)
      expect((res.body as { errors: { field: string }[] }).errors[0]?.field).toBe('teamCode')
    })

    it('휴대폰 번호 형식이 아니면 문자를 보내지 않는다', async () => {
      const res = await post(t, '/auth/signup/sms-code', {
        email: 'badphone@example.com',
        phone: '02-123-4567',
      }).expect(400)
      expect((res.body as { errors: { field: string }[] }).errors[0]?.field).toBe('phone')
      expect(await ownerDb().capturedMail.count()).toBe(0)
    })

    it('가입 화면용 담당·팀 목록을 준다', async () => {
      const res = await t.http().get('/api/v1/org').expect(200)
      const units = res.body as { code: string; teams: { code: string }[] }[]
      expect(units.map((u) => u.code)).toEqual(['DAA', 'DMT', 'DFM', 'DIT'])
      expect(units.find((u) => u.code === 'DIT')?.teams.map((x) => x.code)).toEqual([
        'DCS',
        'DCL',
        'DFC',
        'DTI',
      ])
    })

    it('정의되지 않은 필드와 잘못된 형식은 400과 필드 오류를 준다', async () => {
      const res = await post(t, '/auth/signup/sms-code', {
        email: 'a@example.com',
        phone: 1,
        role: 'admin',
      }).expect(400)
      const fields = (res.body as { errors: { field: string }[] }).errors.map((e) => e.field)
      expect(fields).toEqual(expect.arrayContaining(['role', 'phone']))
    })
  })

  describe('문자 로그인 (ADR-0013)', () => {
    it('로그인은 등록된 번호로 문자만 보내고 가린 번호를 알려 준다', async () => {
      await createUser({ email: 'login-sms@example.com', phone: '+821099998888', withSession: false })
      const res = await post(t, '/auth/login/code', { email: 'login-sms@example.com' }).expect(202)
      expect(res.body).toEqual({ sentTo: '010-****-8888', channel: 'sms', simulated: false })
      const messages = await ownerDb().capturedMail.findMany()
      expect(messages.map((m) => [m.channel, m.to])).toEqual([['sms', '+821099998888']])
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
      expect(res.body).toMatchObject({ type: '/problems/code-locked' })
      expect((await actions()).filter((a) => a === 'auth.login.failed')).toHaveLength(6)
    })

    it('10분이 지난 코드는 거부한다', async () => {
      await createUser({ email: 'e@example.com', withSession: false })
      const { challenge, code } = await requestLogin('e@example.com')
      await ownerDb().verificationCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
      const res = await post(t, '/auth/login/verify', { email: 'e@example.com', code }, [challenge]).expect(
        400,
      )
      expect(res.body).toMatchObject({ type: '/problems/code-expired' })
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
