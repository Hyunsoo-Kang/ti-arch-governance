import { Inject, Injectable } from '@nestjs/common'
import { z } from 'zod'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { PII_CIPHER } from '../../../shared/crypto/crypto.module.js'
import type { PiiCipher } from '../../../shared/crypto/pii-cipher.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { smsBypassed } from '../../../shared/sms/sms-mode.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { UserAccounts } from '../../users/index.js'
import { isCompanyEmail, normalizeEmail } from '../domain/email-domain.js'
import { maskPhone, normalizeKoreanMobile } from '../domain/phone.js'
import type { CodeChannel } from '../domain/verification-code.js'
import type { AuthRequestMeta } from './auth-context.js'
import { AUTH_IDENTITY_REPOSITORY, type AuthIdentityRepository } from './auth-identity.repository.js'
import { CodeIssuer } from './code-issuer.js'
import { CodeVerifier } from './code-verifier.js'
import { type IssuedSession, SessionService } from './session.service.js'

const smsPayload = z.object({ phoneCipher: z.string().min(1), phoneLast4: z.string().regex(/^\d{4}$/) })

export interface AuthenticatedResult {
  userId: string
  session: IssuedSession
}

@Injectable()
export class EmailPolicy {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async requireCompanyEmail(raw: string, purpose: 'signup' | 'login'): Promise<string> {
    const email = normalizeEmail(raw)
    if (isCompanyEmail(email, this.config.ALLOWED_EMAIL_DOMAINS)) return email
    await this.audit.record({
      action: 'auth.code.rejected',
      targetType: 'email',
      actorEmail: email,
      after: { purpose, reason: 'domain' },
    })
    throw new DomainError('domain-not-allowed', '회사 도메인 아님')
  }

  isBootstrapAdmin(email: string): boolean {
    return this.config.BOOTSTRAP_ADMIN_EMAILS.includes(email)
  }
}

@Injectable()
export class SignupGuard {
  constructor(
    @Inject(EmailPolicy) private readonly emails: EmailPolicy,
    @Inject(UserAccounts) private readonly accounts: UserAccounts,
  ) {}

  async newCompanyEmail(raw: string): Promise<string> {
    const email = await this.emails.requireCompanyEmail(raw, 'signup')
    if (await this.accounts.findByEmail(email)) throw new DomainError('already-registered', '이미 가입')
    return email
  }
}

export interface CodeSent {
  challenge: string
  sentTo: string
  channel: CodeChannel
  simulated: boolean
}

@Injectable()
export class RequestSignupEmailCodeHandler {
  constructor(
    @Inject(SignupGuard) private readonly guard: SignupGuard,
    @Inject(CodeIssuer) private readonly issuer: CodeIssuer,
  ) {}

  async execute(input: { email: string }, meta: AuthRequestMeta): Promise<CodeSent> {
    const email = await this.guard.newCompanyEmail(input.email)
    const { challenge } = await this.issuer.issue({
      email,
      purpose: 'signup',
      delivery: { channel: 'email', to: email },
      signupPayload: null,
      meta,
    })
    return { challenge, sentTo: email, channel: 'email', simulated: false }
  }
}

@Injectable()
export class RequestSignupSmsCodeHandler {
  constructor(
    @Inject(SignupGuard) private readonly guard: SignupGuard,
    @Inject(CodeIssuer) private readonly issuer: CodeIssuer,
    @Inject(PII_CIPHER) private readonly cipher: PiiCipher,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async execute(input: { email: string; phone: string }, meta: AuthRequestMeta): Promise<CodeSent> {
    const phone = normalizeKoreanMobile(input.phone)
    if (!phone) throw invalidField('phone', '휴대폰 번호 형식이 아닙니다')
    const email = await this.guard.newCompanyEmail(input.email)
    const { challenge } = await this.issuer.issue({
      email,
      purpose: 'signup',
      delivery: { channel: 'sms', to: phone },
      signupPayload: {
        phoneCipher: Buffer.from(this.cipher.encrypt(phone)).toString('base64'),
        phoneLast4: phone.slice(-4),
      },
      meta,
    })
    return { challenge, sentTo: maskPhone(phone), channel: 'sms', simulated: smsBypassed(this.config) }
  }
}

@Injectable()
export class CheckSignupCodeHandler {
  constructor(
    @Inject(EmailPolicy) private readonly emails: EmailPolicy,
    @Inject(CodeVerifier) private readonly verifier: CodeVerifier,
  ) {}

  async execute(
    input: { email: string; channel: CodeChannel; code: string },
    meta: AuthRequestMeta,
  ): Promise<void> {
    const email = await this.emails.requireCompanyEmail(input.email, 'signup')
    await this.verifier.verify({
      email,
      purpose: 'signup',
      entries: [{ channel: input.channel, code: input.code }],
      challenge: meta.challenge,
      consume: false,
    })
  }
}

@Injectable()
export class VerifySignupHandler {
  constructor(
    @Inject(EmailPolicy) private readonly emails: EmailPolicy,
    @Inject(CodeVerifier) private readonly verifier: CodeVerifier,
    @Inject(UserAccounts) private readonly accounts: UserAccounts,
    @Inject(AUTH_IDENTITY_REPOSITORY) private readonly identities: AuthIdentityRepository,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async execute(
    input: {
      email: string
      emailCode: string
      smsCode: string
      name: string
      teamCode: string
      jobTitle?: string | undefined
    },
    meta: AuthRequestMeta,
  ): Promise<AuthenticatedResult> {
    const email = await this.emails.requireCompanyEmail(input.email, 'signup')
    if (!(await this.accounts.teamExists(input.teamCode)))
      throw invalidField('teamCode', '존재하지 않는 팀입니다')
    const codes = await this.verifier.verify({
      email,
      purpose: 'signup',
      entries: [
        { channel: 'email', code: input.emailCode },
        { channel: 'sms', code: input.smsCode },
      ],
      challenge: meta.challenge,
      consume: false,
    })
    const phone = smsPayload.parse(codes.find((c) => c.channel === 'sms')?.signupPayload)
    const jobTitle = input.jobTitle?.trim() ? input.jobTitle.trim() : null
    // 코드 소진과 계정·세션 생성을 한 트랜잭션에: 가입이 실패하면 코드도 소진되지 않아 그대로 다시 시도할 수 있다
    return this.db.transaction(async () => {
      await this.verifier.consume({ email, purpose: 'signup' }, codes)
      if (await this.accounts.findByEmail(email)) throw new DomainError('already-registered', '이미 가입')
      const user = await this.accounts.register(
        {
          email,
          name: input.name.trim(),
          teamCode: input.teamCode,
          jobTitle,
          phoneCipher: new Uint8Array(Buffer.from(phone.phoneCipher, 'base64')),
          phoneLast4: phone.phoneLast4,
        },
        { bootstrapAdmin: this.emails.isBootstrapAdmin(email) },
      )
      const now = new Date()
      await this.identities.recordEmailLogin(user.id, email, now)
      const session = await this.sessions.issue(user.id, { ip: meta.ip, userAgent: meta.userAgent }, now)
      await this.audit.record({
        action: 'auth.signup.completed',
        targetType: 'user',
        targetId: user.id,
        actorId: user.id,
        actorEmail: email,
      })
      await this.audit.record({
        action: 'auth.login.succeeded',
        targetType: 'user',
        targetId: user.id,
        actorId: user.id,
        actorEmail: email,
      })
      return { userId: user.id, session }
    })
  }
}
