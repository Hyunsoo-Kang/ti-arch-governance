'use client'

import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

export type Me = Schemas['MeDto']
export type SignupVerify = Schemas['SignupVerifyDto']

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
