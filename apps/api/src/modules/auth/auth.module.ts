import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { UsersModule } from '../users/index'
import { AUTH_IDENTITY_REPOSITORY } from './application/auth-identity.repository'
import { CodeIssuer } from './application/code-issuer'
import { CodeVerifier } from './application/code-verifier'
import { LogoutHandler, RequestLoginCodeHandler, VerifyLoginHandler } from './application/login.handlers'
import { SESSION_REPOSITORY } from './application/session.repository'
import { SessionService } from './application/session.service'
import { EmailPolicy, RequestSignupCodeHandler, VerifySignupHandler } from './application/signup.handlers'
import { VERIFICATION_CODE_REPOSITORY } from './application/verification-code.repository'
import { CODE_HASHER } from './domain/code-hasher.port'
import { HmacCodeHasher } from './infrastructure/hmac-code-hasher'
import { PrismaAuthIdentityRepository } from './infrastructure/prisma-auth-identity.repository'
import { PrismaSessionRepository } from './infrastructure/prisma-session.repository'
import { PrismaVerificationCodeRepository } from './infrastructure/prisma-verification-code.repository'
import { AuthController } from './presentation/auth.controller'
import { SessionGuard } from './presentation/session.guard'

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    SessionService,
    CodeIssuer,
    CodeVerifier,
    EmailPolicy,
    RequestSignupCodeHandler,
    VerifySignupHandler,
    RequestLoginCodeHandler,
    VerifyLoginHandler,
    LogoutHandler,
    { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
    { provide: VERIFICATION_CODE_REPOSITORY, useClass: PrismaVerificationCodeRepository },
    { provide: AUTH_IDENTITY_REPOSITORY, useClass: PrismaAuthIdentityRepository },
    { provide: CODE_HASHER, useClass: HmacCodeHasher },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [SessionService],
})
export class AuthModule {}
