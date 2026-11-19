import type { Response } from 'supertest'
import { TEST_ORIGIN, type TestApp } from './app'
import { ownerDb } from './db'

export function cookieFrom(res: Response, name: string): string | null {
  const raw = res.headers['set-cookie'] as unknown
  const list = Array.isArray(raw) ? (raw as string[]) : typeof raw === 'string' ? [raw] : []
  const found = list.find((c) => c.startsWith(`${name}=`))
  if (!found) return null
  const pair = found.split(';')[0] ?? ''
  return pair.endsWith('=') ? null : pair
}

export async function lastCode(email: string): Promise<string> {
  const mail = await ownerDb().capturedMail.findFirstOrThrow({
    where: { to: email },
    orderBy: { createdAt: 'desc' },
  })
  const match = /인증 코드: (\d{6})/.exec(mail.text)
  if (!match?.[1]) throw new Error('메일에서 코드를 찾지 못함')
  return match[1]
}

export const signupBody = (email: string) => ({
  email,
  name: '김아키',
  divisionCode: 'FIN',
  department: 'TI팀',
  jobTitle: 'TA',
})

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
  const sent = await post(t, '/auth/signup/code', signupBody(email)).expect(202)
  const challenge = cookieFrom(sent, 'tig_challenge')
  const verified = await post(t, '/auth/signup/verify', { email, code: await lastCode(email) }, [
    challenge,
  ]).expect(201)
  const session = cookieFrom(verified, 'tig_session')
  if (!session) throw new Error('세션 쿠키 없음')
  return { session, userId: (verified.body as { id: string }).id }
}
