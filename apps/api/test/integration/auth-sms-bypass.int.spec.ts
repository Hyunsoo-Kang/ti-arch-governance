import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/app.js'
import { cookieFrom, lastCode, post, profile, TEST_PHONE } from '../support/auth-flow.js'
import { ownerDb, resetDatabase } from '../support/db.js'
import { createUser } from '../support/session.js'

describe('문자 모의 발송 (SMS_DRIVER=bypass)', () => {
  let t: TestApp
  beforeAll(async () => {
    t = await createTestApp({ SMS_DRIVER: 'bypass' })
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('가입 문자는 보내지 않고 아무 6자리나 통과시키되, 이메일 코드는 실제로 확인한다', async () => {
    const email = 'bypass@example.com'
    const emailSent = await post(t, '/auth/signup/email-code', { email }).expect(202)
    const challenge = cookieFrom(emailSent, 'tig_challenge')
    const smsSent = await post(t, '/auth/signup/sms-code', { email, phone: TEST_PHONE }, [challenge]).expect(
      202,
    )
    expect(smsSent.body).toEqual({ sentTo: '010-****-5678', channel: 'sms', simulated: true })
    expect(await ownerDb().capturedMail.count({ where: { channel: 'sms' } })).toBe(0)

    await post(t, '/auth/signup/check', { email, channel: 'sms', code: '123456' }, [challenge]).expect(204)
    const emailCode = await lastCode(email)
    const wrong = emailCode === '000000' ? '111111' : '000000'
    await post(t, '/auth/signup/check', { email, channel: 'email', code: wrong }, [challenge]).expect(400)

    const verified = await post(
      t,
      '/auth/signup/verify',
      { email, emailCode, smsCode: '987654', ...profile },
      [challenge],
    ).expect(201)
    expect(verified.body).toMatchObject({ phone: '010-****-5678' })
  })

  it('로그인 코드는 이메일로 보내고 틀린 코드는 거부한다', async () => {
    const email = 'login-bypass@example.com'
    await createUser({ email, withSession: false })
    const sent = await post(t, '/auth/login/code', { email }).expect(202)
    expect(sent.body).toEqual({ sentTo: email, channel: 'email', simulated: false })
    const challenge = cookieFrom(sent, 'tig_challenge')
    const code = await lastCode(email)
    const wrong = code === '000000' ? '111111' : '000000'
    await post(t, '/auth/login/verify', { email, code: wrong }, [challenge]).expect(400)
    const ok = await post(t, '/auth/login/verify', { email, code }, [challenge]).expect(200)
    expect(cookieFrom(ok, 'tig_session')).not.toBeNull()
  })
})
