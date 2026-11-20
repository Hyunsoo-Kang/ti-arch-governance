'use client'

import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { toApiError } from '@/shared/lib/api/problem'

export type Me = Schemas['MeDto']
export type SignupVerify = Schemas['SignupVerifyDto']

async function unwrap<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await call.catch((cause: unknown) => {
    throw toApiError(cause)
  })
  if (!response.ok) throw toApiError(error, response)
  return data as T
}

export const authApi = {
  signupEmailCode: (email: string) => unwrap(api.POST('/api/v1/auth/signup/email-code', { body: { email } })),
  signupSmsCode: (email: string, phone: string) =>
    unwrap(api.POST('/api/v1/auth/signup/sms-code', { body: { email, phone } })),
  signupCheck: (email: string, channel: 'email' | 'sms', code: string) =>
    unwrap(api.POST('/api/v1/auth/signup/check', { body: { email, channel, code } })),
  verifySignup: (body: SignupVerify) => unwrap(api.POST('/api/v1/auth/signup/verify', { body })),
  requestLoginCode: (email: string) => unwrap(api.POST('/api/v1/auth/login/code', { body: { email } })),
  verifyLogin: (email: string, code: string) =>
    unwrap(api.POST('/api/v1/auth/login/verify', { body: { email, code } })),
  logout: () => unwrap(api.POST('/api/v1/auth/logout')),
}
