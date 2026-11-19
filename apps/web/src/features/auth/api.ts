'use client'

import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { toApiError } from '@/shared/lib/api/problem'

export type Me = Schemas['MeDto']
export type SignupRequest = Schemas['SignupRequestDto']

async function unwrap<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await call.catch((cause: unknown) => {
    throw toApiError(cause)
  })
  if (!response.ok) throw toApiError(error, response)
  return data as T
}

export const authApi = {
  requestSignupCode: (body: SignupRequest) => unwrap(api.POST('/api/v1/auth/signup/code', { body })),
  verifySignup: (email: string, emailCode: string, smsCode: string) =>
    unwrap(api.POST('/api/v1/auth/signup/verify', { body: { email, emailCode, smsCode } })),
  requestLoginCode: (email: string) => unwrap(api.POST('/api/v1/auth/login/code', { body: { email } })),
  verifyLogin: (email: string, code: string) =>
    unwrap(api.POST('/api/v1/auth/login/verify', { body: { email, code } })),
  logout: () => unwrap(api.POST('/api/v1/auth/logout')),
}
