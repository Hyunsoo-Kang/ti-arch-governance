import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error'
import { AuditRecorder } from '../../audit/index'
import { CODE_HASHER, type CodeHasher } from '../domain/code-hasher.port'
import { type CodePurpose, isUsable } from '../domain/verification-code'
import {
  type StoredCode,
  VERIFICATION_CODE_REPOSITORY,
  type VerificationCodeRepository,
} from './verification-code.repository'

type FailureReason = 'no_challenge' | 'not_found' | 'unusable' | 'mismatch' | 'race'

@Injectable()
export class CodeVerifier {
  constructor(
    @Inject(VERIFICATION_CODE_REPOSITORY) private readonly codes: VerificationCodeRepository,
    @Inject(CODE_HASHER) private readonly hasher: CodeHasher,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async verify(input: {
    email: string
    purpose: CodePurpose
    code: string
    challenge: string | null
    now?: Date
  }): Promise<StoredCode> {
    const now = input.now ?? new Date()
    if (!input.challenge) return this.fail(input, 'no_challenge')
    const stored = await this.codes.findLatestForChallenge(
      input.email,
      input.purpose,
      this.hasher.hashChallenge(input.challenge),
    )
    if (!stored) return this.fail(input, 'not_found')
    if (!isUsable(stored, now)) return this.fail(input, 'unusable')
    if (!this.hasher.matches(input.code, stored.codeHmac)) {
      await this.codes.incrementAttempts(stored.id)
      return this.fail(input, 'mismatch')
    }
    if (!(await this.codes.consume(stored.id, now))) return this.fail(input, 'race')
    return stored
  }

  private async fail(input: { email: string; purpose: CodePurpose }, reason: FailureReason): Promise<never> {
    await this.audit.record({
      action: 'auth.login.failed',
      targetType: 'email',
      actorEmail: input.email,
      after: { purpose: input.purpose, reason },
    })
    throw new DomainError('invalid-code', reason)
  }
}
