import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { MAIL_SENDER, type MailSender } from '../../../shared/mail/mail-sender.port.js'
import { verificationCodeMail } from '../../../shared/mail/templates/verification-code.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { SMS_SENDER, type SmsSender } from '../../../shared/sms/sms-sender.port.js'
import { verificationCodeSms } from '../../../shared/sms/templates/verification-code.js'
import { AuditRecorder } from '../../audit/index.js'
import { CODE_HASHER, type CodeHasher } from '../domain/code-hasher.port.js'
import { fixedCodeFor } from '../domain/fixed-code.js'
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
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async issue(input: {
    email: string
    purpose: CodePurpose
    delivery: Delivery
    signupPayload: unknown
    meta: AuthRequestMeta
    now?: Date
  }): Promise<{ challenge: string }> {
    const now = input.now ?? new Date()
    const { channel } = input.delivery
    const counts = await this.codes.countRecentSends(input.email, input.meta.ip, channel, now)
    const decision = checkSendLimits(counts, now)
    if (!decision.ok) {
      throw new DomainError('rate-limited', '발송 제한', { retryAfterSeconds: decision.retryAfterSeconds })
    }
    const challenge =
      input.meta.challenge && CHALLENGE_PATTERN.test(input.meta.challenge)
        ? input.meta.challenge
        : this.hasher.generateChallenge()
    const challengeHash = this.hasher.hashChallenge(challenge)
    const fixed = fixedCodeFor(this.config, input.email)
    const code = fixed ?? this.hasher.generateCode()

    // 코드는 먼저 커밋하고 발송은 트랜잭션 밖에서 한다. 발송(최대 10~15초)을 트랜잭션 안에 두면 트랜잭션이 만료돼
    // "받은 코드가 DB에 없는" 상태가 생기고 그동안 커넥션을 붙잡는다. 발송이 실패하면 방금 만든 코드를 무효로 돌린다.
    await this.db.transaction(async () => {
      await this.codes.invalidateForChallenge(input.email, channel, challengeHash, now)
      await this.codes.create({
        email: input.email,
        purpose: input.purpose,
        channel,
        codeHmac: this.hasher.hashCode(code),
        challengeHash,
        signupPayload: input.signupPayload,
        expiresAt: newCodeExpiry(now),
        requestIp: input.meta.ip,
      })
    })
    if (!fixed) {
      try {
        await (channel === 'email'
          ? this.mail.send(verificationCodeMail(input.delivery.to, code, input.purpose))
          : this.sms.send(verificationCodeSms(input.delivery.to, code, input.purpose)))
      } catch (error) {
        await this.codes.invalidateForChallenge(input.email, channel, challengeHash, new Date())
        throw error
      }
    }
    await this.audit.record({
      action: 'auth.code.sent',
      targetType: 'email',
      actorEmail: input.email,
      after: { purpose: input.purpose, channel, ...(fixed ? { fixed: true } : {}) },
    })
    return { challenge }
  }
}
