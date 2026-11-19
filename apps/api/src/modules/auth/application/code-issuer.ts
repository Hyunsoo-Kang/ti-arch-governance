import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error'
import { MAIL_SENDER, type MailSender } from '../../../shared/mail/mail-sender.port'
import { verificationCodeMail } from '../../../shared/mail/templates/verification-code'
import { Database } from '../../../shared/prisma/transaction'
import { AuditRecorder } from '../../audit/index'
import { CODE_HASHER, type CodeHasher } from '../domain/code-hasher.port'
import { checkSendLimits, type CodePurpose, newCodeExpiry } from '../domain/verification-code'
import type { AuthRequestMeta } from './auth-context'
import { VERIFICATION_CODE_REPOSITORY, type VerificationCodeRepository } from './verification-code.repository'

const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43}$/

@Injectable()
export class CodeIssuer {
  constructor(
    @Inject(VERIFICATION_CODE_REPOSITORY) private readonly codes: VerificationCodeRepository,
    @Inject(CODE_HASHER) private readonly hasher: CodeHasher,
    @Inject(MAIL_SENDER) private readonly mail: MailSender,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async issue(input: {
    email: string
    purpose: CodePurpose
    signupPayload: unknown
    meta: AuthRequestMeta
    now?: Date
  }): Promise<{ challenge: string }> {
    const now = input.now ?? new Date()
    const decision = checkSendLimits(await this.codes.countRecentSends(input.email, input.meta.ip, now), now)
    if (!decision.ok) {
      throw new DomainError('rate-limited', '발송 제한', { retryAfterSeconds: decision.retryAfterSeconds })
    }
    const challenge =
      input.meta.challenge && CHALLENGE_PATTERN.test(input.meta.challenge)
        ? input.meta.challenge
        : this.hasher.generateChallenge()
    const challengeHash = this.hasher.hashChallenge(challenge)
    const code = this.hasher.generateCode()

    await this.db.transaction(async () => {
      await this.codes.invalidateForChallenge(input.email, challengeHash, now)
      await this.codes.create({
        email: input.email,
        purpose: input.purpose,
        codeHmac: this.hasher.hashCode(code),
        challengeHash,
        signupPayload: input.signupPayload,
        expiresAt: newCodeExpiry(now),
        requestIp: input.meta.ip,
      })
      await this.mail.send(verificationCodeMail(input.email, code, input.purpose))
      await this.audit.record({
        action: 'auth.code.sent',
        targetType: 'email',
        actorEmail: input.email,
        after: { purpose: input.purpose },
      })
    })
    return { challenge }
  }
}
