import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { PII_CIPHER } from '../../../shared/crypto/crypto.module.js'
import type { PiiCipher } from '../../../shared/crypto/pii-cipher.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { smsBypassed } from '../../../shared/sms/sms-mode.js'
import { AuditRecorder } from '../../audit/index.js'
import { UserAccounts } from '../../users/index.js'
import { maskPhone } from '../domain/phone.js'
import type { AuthRequestMeta } from './auth-context.js'
import { AUTH_IDENTITY_REPOSITORY, type AuthIdentityRepository } from './auth-identity.repository.js'
import { CodeIssuer } from './code-issuer.js'
import { CodeVerifier } from './code-verifier.js'
import { SessionService } from './session.service.js'
import { type AuthenticatedResult, type CodeSent, EmailPolicy } from './signup.handlers.js'

@Injectable()
export class RequestLoginCodeHandler {
  constructor(
    @Inject(EmailPolicy) private readonly emails: EmailPolicy,
    @Inject(UserAccounts) private readonly accounts: UserAccounts,
    @Inject(CodeIssuer) private readonly issuer: CodeIssuer,
    @Inject(PII_CIPHER) private readonly cipher: PiiCipher,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async execute(input: { email: string }, meta: AuthRequestMeta): Promise<CodeSent> {
    const email = await this.emails.requireCompanyEmail(input.email, 'login')
    const account = await this.accounts.findByEmail(email)
    if (!account) throw new DomainError('not-registered', '미가입')
    if (account.status !== 'active') throw new DomainError('user-inactive', '비활성')
    if (smsBypassed(this.config)) {
      const { challenge } = await this.issuer.issue({
        email,
        purpose: 'login',
        delivery: { channel: 'email', to: email },
        signupPayload: null,
        meta,
      })
      return { challenge, sentTo: email, channel: 'email', simulated: false }
    }
    if (account.phoneCipher.length === 0) throw new DomainError('phone-missing', '번호 없음')
    const phone = this.cipher.decrypt(account.phoneCipher)
    const { challenge } = await this.issuer.issue({
      email,
      purpose: 'login',
      delivery: { channel: 'sms', to: phone },
      signupPayload: null,
      meta,
    })
    return { challenge, sentTo: maskPhone(phone), channel: 'sms', simulated: false }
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
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async execute(input: { email: string; code: string }, meta: AuthRequestMeta): Promise<AuthenticatedResult> {
    const email = await this.emails.requireCompanyEmail(input.email, 'login')
    const codes = await this.verifier.verify({
      email,
      purpose: 'login',
      entries: [{ channel: smsBypassed(this.config) ? 'email' : 'sms', code: input.code }],
      challenge: meta.challenge,
      consume: false,
    })
    const account = await this.accounts.findByEmail(email)
    if (!account) throw new DomainError('not-registered', '미가입')
    if (account.status !== 'active') throw new DomainError('user-inactive', '비활성')
    // 코드 소진과 세션 발급을 한 트랜잭션에(세션 발급이 실패하면 같은 코드로 다시 시도할 수 있다)
    return this.db.transaction(async () => {
      const now = new Date()
      await this.verifier.consume({ email, purpose: 'login' }, codes, now)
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
