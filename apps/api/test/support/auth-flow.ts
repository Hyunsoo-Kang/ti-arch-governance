import type { Response } from 'supertest'
import { TEST_ORIGIN, type TestApp } from './app.js'
import { ownerDb } from './db.js'

export const TEST_PHONE = '010-1234-5678'
export const TEST_PHONE_E164 = '+821012345678'
export const DEFAULT_USER_PHONE_E164 = '+821000000000'

export function cookieFrom(res: Response, name: string): string | null {
  const raw = res.headers['set-cookie'] as unknown
  const list = Array.isArray(raw) ? (raw as string[]) : typeof raw === 'string' ? [raw] : []
  const found = list.find((c) => c.startsWith(`${name}=`))
  if (!found) return null
  const pair = found.split(';')[0] ?? ''
  return pair.endsWith('=') ? null : pair
}

async function lastCaptured(channel: 'email' | 'sms', to: string, pattern: RegExp): Promise<string> {
  const message = await ownerDb().capturedMail.findFirstOrThrow({
    where: { channel, to },
    orderBy: { createdAt: 'desc' },
  })
  const match = pattern.exec(message.text)
  if (!match?.[1]) throw new Error(`${channel}에서 코드를 찾지 못함`)
  return match[1]
}

export function lastCode(email: string): Promise<string> {
  return lastCaptured('email', email, /인증 코드: (\d{6})/)
}

export function lastSms(phoneE164: string = DEFAULT_USER_PHONE_E164): Promise<string> {
  return lastCaptured('sms', phoneE164, /인증 코드 (\d{6})/)
}

export async function signupCodes(email: string, phoneE164 = TEST_PHONE_E164) {
  return { emailCode: await lastCode(email), smsCode: await lastSms(phoneE164) }
}

export const profile = { name: '김아키', teamCode: 'DTI', jobTitle: 'TA' }

export async function requestSignupCodes(
  t: TestApp,
  email: string,
  phone = TEST_PHONE,
): Promise<{ challenge: string | null; sentTo: string }> {
  const emailSent = await post(t, '/auth/signup/email-code', { email }).expect(202)
  const challenge = cookieFrom(emailSent, 'tig_challenge')
  const smsSent = await post(t, '/auth/signup/sms-code', { email, phone }, [challenge]).expect(202)
  return { challenge, sentTo: (smsSent.body as { sentTo: string }).sentTo }
}

export function post(t: TestApp, path: string, body: object, cookies: (string | null)[] = []) {
  const req = t.http().post(`/api/v1${path}`).set('Origin', TEST_ORIGIN).send(body)
  const cookie = cookies.filter((c): c is string => c !== null).join('; ')
  return cookie ? req.set('Cookie', cookie) : req
}

export async function backdateCodes(email: string, ms: number): Promise<void> {
  await ownerDb()
    .$executeRaw`UPDATE verification_code SET created_at = created_at - make_interval(secs => ${ms / 1000}) WHERE email = ${email}`
}

export async function signupAndLogin(
  t: TestApp,
  email: string,
): Promise<{ session: string; userId: string }> {
  const { challenge } = await requestSignupCodes(t, email)
  const verified = await post(
    t,
    '/auth/signup/verify',
    { email, ...(await signupCodes(email)), ...profile },
    [challenge],
  ).expect(201)
  const session = cookieFrom(verified, 'tig_session')
  if (!session) throw new Error('세션 쿠키 없음')
  return { session, userId: (verified.body as { id: string }).id }
}
