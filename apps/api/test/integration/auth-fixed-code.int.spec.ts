import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/app.js'
import { backdateCodes, cookieFrom, post, profile, TEST_PHONE } from '../support/auth-flow.js'
import { ownerDb, resetDatabase } from '../support/db.js'

const SERVICE = 'svc-admin@example.com'
const CODE = '482913'

describe('고정 코드 계정 (ADR-0017)', () => {
  let t: TestApp
  beforeAll(async () => {
    t = await createTestApp({
      FIXED_CODE_EMAILS: SERVICE,
      FIXED_CODE: CODE,
      BOOTSTRAP_ADMIN_EMAILS: `boot@example.com,${SERVICE}`,
    })
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('메일·문자를 보내지 않고 고정 코드로 가입하면 관리자가 되고 같은 코드로 로그인한다', async () => {
    const emailSent = await post(t, '/auth/signup/email-code', { email: SERVICE }).expect(202)
    const challenge = cookieFrom(emailSent, 'tig_challenge')
    await post(t, '/auth/signup/sms-code', { email: SERVICE, phone: TEST_PHONE }, [challenge]).expect(202)
    expect(await ownerDb().capturedMail.count()).toBe(0)
    const joined = await post(
      t,
      '/auth/signup/verify',
      { email: SERVICE, emailCode: CODE, smsCode: CODE, ...profile },
      [challenge],
    ).expect(201)
    expect(joined.body).toMatchObject({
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

    await backdateCodes(SERVICE, 2 * 60 * 1000)
    const sent = await post(t, '/auth/login/code', { email: SERVICE }).expect(202)
    const login = cookieFrom(sent, 'tig_challenge')
    await post(t, '/auth/login/verify', { email: SERVICE, code: '000000' }, [login]).expect(400)
    await post(t, '/auth/login/verify', { email: SERVICE, code: CODE }, [login]).expect(200)
    expect(await ownerDb().capturedMail.count()).toBe(0)
    const sends = await ownerDb().auditEntry.findMany({ where: { action: 'auth.code.sent' } })
    expect(sends.every((a) => (a.after as { fixed?: boolean }).fixed === true)).toBe(true)
  })

  it('다른 계정은 고정 코드로 들어갈 수 없다', async () => {
    const email = 'kim@example.com'
    const sent = await post(t, '/auth/signup/email-code', { email }).expect(202)
    const challenge = cookieFrom(sent, 'tig_challenge')
    await post(t, '/auth/signup/check', { email, channel: 'email', code: CODE }, [challenge]).expect(400)
    expect(await ownerDb().capturedMail.count()).toBe(1)
  })
})
