import { Inject, Injectable } from '@nestjs/common'
import { z } from 'zod'
import { APP_CONFIG } from '../../../shared/config/config.module'
import type { AppConfig } from '../../../shared/config/config.schema'
import { DomainError } from '../../../shared/errors/domain-error'
import { Database } from '../../../shared/prisma/transaction'
import { AuditRecorder } from '../../audit/index'
import { UserAccounts } from '../../users/index'
import { isCompanyEmail, normalizeEmail } from '../domain/email-domain'
import type { AuthRequestMeta } from './auth-context'
import { AUTH_IDENTITY_REPOSITORY, type AuthIdentityRepository } from './auth-identity.repository'
import { CodeIssuer } from './code-issuer'
import { CodeVerifier } from './code-verifier'
import { type IssuedSession, SessionService } from './session.service'

const signupPayload = z.object({
  name: z.string().min(1).max(50),
  teamCode: z.string().regex(/^[A-Z]{3}$/),
  jobTitle: z
    .string()
    .trim()
    .max(50)
    .nullish()
    .transform((value) => (value ? value : null)),
})
export type SignupProfile = z.infer<typeof signupPayload>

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
export class RequestSignupCodeHandler {
  constructor(
    @Inject(EmailPolicy) private readonly emails: EmailPolicy,
    @Inject(UserAccounts) private readonly accounts: UserAccounts,
    @Inject(CodeIssuer) private readonly issuer: CodeIssuer,
  ) {}

  async execute(
    input: { email: string; name: string; teamCode: string; jobTitle?: string | undefined },
    meta: AuthRequestMeta,
  ): Promise<{ challenge: string }> {
    const email = await this.emails.requireCompanyEmail(input.email, 'signup')
    if (await this.accounts.findByEmail(email)) throw new DomainError('already-registered', '이미 가입')
    const profile = signupPayload.parse(input)
    if (!(await this.accounts.teamExists(profile.teamCode))) {
      throw new DomainError('validation', '없는 팀', {
        errors: [{ field: 'teamCode', message: '존재하지 않는 팀입니다' }],
      })
    }
    return this.issuer.issue({ email, purpose: 'signup', signupPayload: profile, meta })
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

  async execute(input: { email: string; code: string }, meta: AuthRequestMeta): Promise<AuthenticatedResult> {
    const email = await this.emails.requireCompanyEmail(input.email, 'signup')
    const stored = await this.verifier.verify({
      email,
      purpose: 'signup',
      code: input.code,
      challenge: meta.challenge,
    })
    const profile = signupPayload.parse(stored.signupPayload)
    return this.db.transaction(async () => {
      if (await this.accounts.findByEmail(email)) throw new DomainError('already-registered', '이미 가입')
      const user = await this.accounts.register(
        { email, ...profile },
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
