import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error'
import { Database } from '../../../shared/prisma/transaction'
import { AuditRecorder } from '../../audit/index'
import { UserAccounts } from '../../users/index'
import type { AuthRequestMeta } from './auth-context'
import { AUTH_IDENTITY_REPOSITORY, type AuthIdentityRepository } from './auth-identity.repository'
import { CodeIssuer } from './code-issuer'
import { CodeVerifier } from './code-verifier'
import { SessionService } from './session.service'
import { type AuthenticatedResult, EmailPolicy } from './signup.handlers'

@Injectable()
export class RequestLoginCodeHandler {
  constructor(
    @Inject(EmailPolicy) private readonly emails: EmailPolicy,
    @Inject(UserAccounts) private readonly accounts: UserAccounts,
    @Inject(CodeIssuer) private readonly issuer: CodeIssuer,
  ) {}

  async execute(input: { email: string }, meta: AuthRequestMeta): Promise<{ challenge: string }> {
    const email = await this.emails.requireCompanyEmail(input.email, 'login')
    const account = await this.accounts.findByEmail(email)
    if (!account) throw new DomainError('not-registered', '미가입')
    if (account.status !== 'active') throw new DomainError('user-inactive', '비활성')
    return this.issuer.issue({ email, purpose: 'login', signupPayload: null, meta })
  }
}

@Injectable()
export class VerifyLoginHandler {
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
    const email = await this.emails.requireCompanyEmail(input.email, 'login')
    await this.verifier.verify({ email, purpose: 'login', code: input.code, challenge: meta.challenge })
    const account = await this.accounts.findByEmail(email)
    if (!account) throw new DomainError('not-registered', '미가입')
    if (account.status !== 'active') throw new DomainError('user-inactive', '비활성')
    return this.db.transaction(async () => {
      const now = new Date()
      await this.identities.recordEmailLogin(account.id, email, now)
      const session = await this.sessions.issue(account.id, { ip: meta.ip, userAgent: meta.userAgent }, now)
      await this.audit.record({
        action: 'auth.login.succeeded',
        targetType: 'user',
        targetId: account.id,
        actorId: account.id,
        actorEmail: email,
      })
      return { userId: account.id, session }
    })
  }
}

@Injectable()
export class LogoutHandler {
  constructor(
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async execute(input: { sessionId: string; userId: string }): Promise<void> {
    await this.sessions.revoke(input.sessionId)
    await this.audit.record({
      action: 'auth.logout',
      targetType: 'user',
      targetId: input.userId,
      actorId: input.userId,
    })
  }
}
