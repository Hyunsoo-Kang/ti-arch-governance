import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { MAIL_SENDER, type MailSender } from '../../../shared/mail/mail-sender.port.js'
import { verificationCodeMail } from '../../../shared/mail/templates/verification-code.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { SMS_SENDER, type SmsSender } from '../../../shared/sms/sms-sender.port.js'
import { verificationCodeSms } from '../../../shared/sms/templates/verification-code.js'
import { AuditRecorder } from '../../audit/index.js'
import { CODE_HASHER, type CodeHasher } from '../domain/code-hasher.port.js'
import {
  checkSendLimits,
  type CodeChannel,
  type CodePurpose,
  newCodeExpiry,
} from '../domain/verification-code.js'
import type { AuthRequestMeta } from './auth-context.js'
import {
  VERIFICATION_CODE_REPOSITORY,
  type VerificationCodeRepository,
} from './verification-code.repository.js'

const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43}$/

export interface Delivery {
  channel: CodeChannel
  to: string
}

@Injectable()
export class CodeIssuer {
  constructor(
    @Inject(VERIFICATION_CODE_REPOSITORY) private readonly codes: VerificationCodeRepository,
    @Inject(CODE_HASHER) private readonly hasher: CodeHasher,
    @Inject(MAIL_SENDER) private readonly mail: MailSender,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async issue(input: {
    email: string
    purpose: CodePurpose
    deliveries: Delivery[]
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

    await this.db.transaction(async () => {
      await this.codes.invalidateForChallenge(input.email, challengeHash, now)
      for (const delivery of input.deliveries) {
        const code = this.hasher.generateCode()
        await this.codes.create({
          email: input.email,
          purpose: input.purpose,
          channel: delivery.channel,
          codeHmac: this.hasher.hashCode(code),
          challengeHash,
          signupPayload: input.signupPayload,
          expiresAt: newCodeExpiry(now),
          requestIp: input.meta.ip,
        })
        await this.deliver(delivery, code, input.purpose)
      }
      await this.audit.record({
        action: 'auth.code.sent',
        targetType: 'email',
        actorEmail: input.email,
        after: { purpose: input.purpose, channels: input.deliveries.map((d) => d.channel) },
      })
    })
    return { challenge }
  }

  private deliver(delivery: Delivery, code: string, purpose: CodePurpose): Promise<void> {
    return delivery.channel === 'email'
      ? this.mail.send(verificationCodeMail(delivery.to, code, purpose))
      : this.sms.send(verificationCodeSms(delivery.to, code, purpose))
  }
}
