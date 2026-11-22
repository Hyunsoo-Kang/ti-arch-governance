import { Writable } from 'node:stream'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createRootLogger, PinoNestLogger } from '../../src/shared/logging/logger.js'
import { createTestApp, TEST_ORIGIN, type TestApp } from '../support/app.js'
import { post, signupAndLogin, signupCodes } from '../support/auth-flow.js'
import { resetDatabase } from '../support/db.js'
import { createUser } from '../support/session.js'

describe('보안 점검', () => {
  let t: TestApp
  const lines: string[] = []
  const sink = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(chunk.toString())
      done()
    },
  })

  beforeAll(async () => {
    t = await createTestApp({}, new PinoNestLogger(createRootLogger('trace', sink)))
  })
  afterAll(() => t.close())
  beforeEach(() => resetDatabase())

  it('Origin이 다르면 상태를 바꾸는 요청을 403으로 막는다', async () => {
    const res = await t
      .http()
      .post('/api/v1/auth/signup/email-code')
      .set('Origin', 'https://evil.example.net')
      .send({ email: 'kim@example.com' })
      .expect(403)
    expect(res.body).toMatchObject({ type: '/problems/origin-not-allowed' })
  })

  it('정의되지 않은 필드는 400으로 거절한다', async () => {
    const res = await post(t, '/auth/signup/email-code', { email: 'kim@example.com', role: 'admin' }).expect(
      400,
    )
    expect(res.body).toMatchObject({ type: '/problems/validation', status: 400 })
  })

  it('원칙 경로도 Origin 검사와 정의되지 않은 필드 거절을 따른다', async () => {
    const architect = await createUser({ grants: [{ role: 'architect', area: 'TA', division: 'FIN' }] })
    const body = { area: 'TA', name: '보안 원칙', scope: { kind: 'divisions', codes: ['FIN'] } }
    await t
      .http()
      .post('/api/v1/principles')
      .set('Origin', 'https://evil.example.net')
      .set('Cookie', architect.cookie)
      .send(body)
      .expect(403)
    const extra = await t
      .http()
      .post('/api/v1/principles')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', architect.cookie)
      .send({ ...body, status: 'approved' })
      .expect(400)
    expect(extra.body).toMatchObject({ type: '/problems/validation' })
    await t
      .http()
      .post('/api/v1/principles')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', architect.cookie)
      .send({ ...body, scope: { kind: 'divisions', codes: ['FIN'], extra: true } })
      .expect(400)
  })

  it('Problem 응답에 스택·내부 메시지를 싣지 않는다', async () => {
    const responses = [
      await post(t, '/auth/signup/email-code', { email: 'kim@example.com', role: 'admin' }),
      await t.http().get('/api/v1/me').set('Origin', TEST_ORIGIN),
      await t.http().get('/api/v1/no-such-route').set('Origin', TEST_ORIGIN),
      await t
        .http()
        .post('/api/v1/auth/signup/email-code')
        .set('Origin', TEST_ORIGIN)
        .set('Content-Type', 'application/json')
        .send('{"email":"leak@example.com",'),
    ]
    for (const res of responses) {
      expect(res.status).toBeGreaterThanOrEqual(400)
      expect(res.headers['content-type']).toContain('application/problem+json')
      const text = JSON.stringify(res.body)
      expect(text).not.toMatch(/stack|at \w+ \(|node_modules|prisma|SyntaxError/i)
      expect(Object.keys(res.body as object).sort()).toEqual(
        expect.arrayContaining(['status', 'title', 'type']),
      )
    }
  })

  it('로그에 이메일·인증 코드·세션 토큰을 남기지 않는다', async () => {
    const email = 'secret.user@example.com'
    const { session } = await signupAndLogin(t, email)
    const codes = await signupCodes(email)
    await t
      .http()
      .post('/api/v1/auth/signup/email-code')
      .set('Origin', TEST_ORIGIN)
      .set('Content-Type', 'application/json')
      .send(`{"email":"${email}",`)
    const log = lines.join('')
    expect(log).toContain('Mapped {/api/v1/auth/signup/email-code, POST}')
    expect(log).not.toContain(email)
    expect(log).not.toContain('secret.user')
    expect(log).not.toContain(codes.emailCode)
    expect(log).not.toContain(codes.smsCode)
    expect(log).not.toContain(session.slice(session.indexOf('=') + 1))
  })
})
