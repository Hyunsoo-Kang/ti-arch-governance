import { Inject, Injectable } from '@nestjs/common'
import { z } from 'zod'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { PII_CIPHER } from '../../../shared/crypto/crypto.module.js'
import type { PiiCipher } from '../../../shared/crypto/pii-cipher.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { UserAccounts } from '../../users/index.js'
import { isCompanyEmail, normalizeEmail } from '../domain/email-domain.js'
import { maskPhone, normalizeKoreanMobile } from '../domain/phone.js'
import type { AuthRequestMeta } from './auth-context.js'
import { AUTH_IDENTITY_REPOSITORY, type AuthIdentityRepository } from './auth-identity.repository.js'
import { CodeIssuer } from './code-issuer.js'
import { CodeVerifier } from './code-verifier.js'
import { type IssuedSession, SessionService } from './session.service.js'

const signupPayload = z.object({
  name: z.string().min(1).max(50),
  teamCode: z.string().regex(/^[A-Z]{3}$/),
  jobTitle: z
    .string()
    .trim()
    .max(50)
    .nullish()
    .transform((value) => (value ? value : null)),
  phoneCipher: z.string().min(1),
  phoneLast4: z.string().regex(/^\d{4}$/),
})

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

function invalidField(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

@Injectable()
export class RequestSignupCodeHandler {
  constructor(
    @Inject(EmailPolicy) private readonly emails: EmailPolicy,
    @Inject(UserAccounts) private readonly accounts: UserAccounts,
    @Inject(CodeIssuer) private readonly issuer: CodeIssuer,
    @Inject(PII_CIPHER) private readonly cipher: PiiCipher,
  ) {}

  async execute(
    input: { email: string; name: string; phone: string; teamCode: string; jobTitle?: string | undefined },
    meta: AuthRequestMeta,
  ): Promise<{ challenge: string; sentTo: string }> {
    const email = await this.emails.requireCompanyEmail(input.email, 'signup')
    const phone = normalizeKoreanMobile(input.phone)
    if (!phone) throw invalidField('phone', '휴대폰 번호 형식이 아닙니다')
    if (await this.accounts.findByEmail(email)) throw new DomainError('already-registered', '이미 가입')
    if (!(await this.accounts.teamExists(input.teamCode)))
      throw invalidField('teamCode', '존재하지 않는 팀입니다')
    const payload = signupPayload.parse({
      name: input.name,
      teamCode: input.teamCode,
      jobTitle: input.jobTitle,
      phoneCipher: Buffer.from(this.cipher.encrypt(phone)).toString('base64'),
      phoneLast4: phone.slice(-4),
    })
    const { challenge } = await this.issuer.issue({
      email,
      purpose: 'signup',
      deliveries: [
        { channel: 'email', to: email },
        { channel: 'sms', to: phone },
      ],
      signupPayload: payload,
      meta,
    })
    return { challenge, sentTo: maskPhone(phone) }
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
    input: { email: string; emailCode: string; smsCode: string },
    meta: AuthRequestMeta,
  ): Promise<AuthenticatedResult> {
    const email = await this.emails.requireCompanyEmail(input.email, 'signup')
    const [stored] = await this.verifier.verify({
      email,
      purpose: 'signup',
      entries: [
        { channel: 'email', code: input.emailCode },
        { channel: 'sms', code: input.smsCode },
      ],
      challenge: meta.challenge,
    })
    const profile = signupPayload.parse(stored?.signupPayload)
    return this.db.transaction(async () => {
      if (await this.accounts.findByEmail(email)) throw new DomainError('already-registered', '이미 가입')
      const user = await this.accounts.register(
        {
          email,
          name: profile.name,
          teamCode: profile.teamCode,
          jobTitle: profile.jobTitle,
          phoneCipher: new Uint8Array(Buffer.from(profile.phoneCipher, 'base64')),
          phoneLast4: profile.phoneLast4,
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
