import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { CODE_HASHER, type CodeHasher } from '../domain/code-hasher.port.js'
import { type CodeChannel, type CodePurpose, isUsable } from '../domain/verification-code.js'
import {
  type StoredCode,
  VERIFICATION_CODE_REPOSITORY,
  type VerificationCodeRepository,
} from './verification-code.repository.js'

type FailureReason = 'no_challenge' | 'not_found' | 'unusable' | 'mismatch' | 'race'

export interface CodeEntry {
  channel: CodeChannel
  code: string
}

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
    entries: CodeEntry[]
    challenge: string | null
    consume?: boolean
    now?: Date
  }): Promise<StoredCode[]> {
    const now = input.now ?? new Date()
    if (!input.challenge) return this.fail(input, 'no_challenge')
    const challengeHash = this.hasher.hashChallenge(input.challenge)
    const matched: StoredCode[] = []
    for (const entry of input.entries) {
      const stored = await this.codes.findLatestForChallenge(
        input.email,
        input.purpose,
        entry.channel,
        challengeHash,
      )
      if (!stored) return this.fail(input, 'not_found', entry.channel)
      if (!isUsable(stored, now)) return this.fail(input, 'unusable', entry.channel)
      if (!this.hasher.matches(entry.code, stored.codeHmac)) {
        await this.codes.incrementAttempts(stored.id)
        return this.fail(input, 'mismatch', entry.channel)
      }
      matched.push(stored)
    }
    if (input.consume === false) return matched
    for (const stored of matched) {
      if (!(await this.codes.consume(stored.id, now))) return this.fail(input, 'race', stored.channel)
    }
    return matched
  }

  private async fail(
    input: { email: string; purpose: CodePurpose },
    reason: FailureReason,
    channel?: CodeChannel,
  ): Promise<never> {
    await this.audit.record({
      action: 'auth.login.failed',
      targetType: 'email',
      actorEmail: input.email,
      after: { purpose: input.purpose, reason, ...(channel ? { channel } : {}) },
    })
    throw new DomainError(
      'invalid-code',
      reason,
      channel ? { errors: [{ field: `${channel}Code`, message: reason }] } : {},
    )
  }
}
