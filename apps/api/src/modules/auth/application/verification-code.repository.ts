import type { CodeChannel, CodePurpose, CodeState, SendCounts } from '../domain/verification-code.js'

export interface StoredCode extends CodeState {
  id: string
  email: string
  purpose: CodePurpose
  channel: CodeChannel
  codeHmac: Uint8Array
  signupPayload: unknown
  issuedBy: string | null
}

export interface NewCode {
  email: string
  purpose: CodePurpose
  channel: CodeChannel
  codeHmac: Uint8Array
  challengeHash: Uint8Array
  signupPayload: unknown
  expiresAt: Date
  requestIp: string | null
}

export const VERIFICATION_CODE_REPOSITORY = Symbol('VERIFICATION_CODE_REPOSITORY')

export interface VerificationCodeRepository {
  countRecentSends(email: string, ip: string | null, channel: CodeChannel, now: Date): Promise<SendCounts>
  invalidateForChallenge(
    email: string,
    channel: CodeChannel,
    challengeHash: Uint8Array,
    now: Date,
  ): Promise<void>
  create(code: NewCode): Promise<void>
  findLatestForChallenge(
    email: string,
    purpose: CodePurpose,
    channel: CodeChannel,
    challengeHash: Uint8Array,
  ): Promise<StoredCode | null>
  incrementAttempts(id: string): Promise<number>
  consume(id: string, now: Date): Promise<boolean>
  findReissuableForEmail(email: string, now: Date): Promise<StoredCode[]>
  reissue(
    id: string,
    update: { codeHmac: Uint8Array; attempts: number; expiresAt: Date; issuedBy: string },
  ): Promise<void>
}
