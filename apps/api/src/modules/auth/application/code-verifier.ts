import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { DomainError, type ErrorCode } from '../../../shared/errors/domain-error.js'
import { smsBypassed } from '../../../shared/sms/sms-mode.js'
import { AuditRecorder } from '../../audit/index.js'
import { CODE_HASHER, type CodeHasher } from '../domain/code-hasher.port.js'
import {
  type CodeChannel,
  type CodePurpose,
  type CodeRejection,
  rejectionOf,
} from '../domain/verification-code.js'
import {
  type StoredCode,
  VERIFICATION_CODE_REPOSITORY,
  type VerificationCodeRepository,
} from './verification-code.repository.js'

type FailureReason = 'no_challenge' | 'not_found' | CodeRejection | 'mismatch' | 'race'

const ERROR_BY_REASON: Record<FailureReason, ErrorCode> = {
  mismatch: 'invalid-code',
  expired: 'code-expired',
  locked: 'code-locked',
  used: 'code-unavailable',
  not_found: 'code-unavailable',
  no_challenge: 'code-unavailable',
  race: 'code-unavailable',
}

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
    @Inject(APP_CONFIG) private readonly config: AppConfig,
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
      const rejection = rejectionOf(stored, now)
      if (rejection) return this.fail(input, rejection, entry.channel)
      const bypass = entry.channel === 'sms' && smsBypassed(this.config)
      if (!bypass && !this.hasher.matches(entry.code, stored.codeHmac)) {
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
      ERROR_BY_REASON[reason],
      reason,
      channel ? { errors: [{ field: `${channel}Code`, message: reason }] } : {},
    )
  }
}
