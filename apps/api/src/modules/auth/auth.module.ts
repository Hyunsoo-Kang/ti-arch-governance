import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { UsersModule } from '../users/index.js'
import { AUTH_IDENTITY_REPOSITORY } from './application/auth-identity.repository.js'
import { CodeIssuer } from './application/code-issuer.js'
import { CodeVerifier } from './application/code-verifier.js'
import { IssueEmergencyCodeHandler } from './application/issue-emergency-code.handler.js'
import { LogoutHandler, RequestLoginCodeHandler, VerifyLoginHandler } from './application/login.handlers.js'
import { OnUserDeactivated } from './application/on-user-deactivated.js'
import { SESSION_REPOSITORY } from './application/session.repository.js'
import { SessionService } from './application/session.service.js'
import {
  CheckSignupCodeHandler,
  EmailPolicy,
  RequestSignupEmailCodeHandler,
  RequestSignupSmsCodeHandler,
  SignupGuard,
  VerifySignupHandler,
} from './application/signup.handlers.js'
import { VERIFICATION_CODE_REPOSITORY } from './application/verification-code.repository.js'
import { CODE_HASHER } from './domain/code-hasher.port.js'
import { HmacCodeHasher } from './infrastructure/hmac-code-hasher.js'
import { PrismaAuthIdentityRepository } from './infrastructure/prisma-auth-identity.repository.js'
import { PrismaSessionRepository } from './infrastructure/prisma-session.repository.js'
import { PrismaVerificationCodeRepository } from './infrastructure/prisma-verification-code.repository.js'
import { AuthController } from './presentation/auth.controller.js'
import { EmergencyCodesController } from './presentation/emergency-codes.controller.js'
import { SessionGuard } from './presentation/session.guard.js'

@Module({
  imports: [UsersModule],
  controllers: [AuthController, EmergencyCodesController],
  providers: [
    SessionService,
    CodeIssuer,
    CodeVerifier,
    EmailPolicy,
    SignupGuard,
    RequestSignupEmailCodeHandler,
    RequestSignupSmsCodeHandler,
    CheckSignupCodeHandler,
    VerifySignupHandler,
    RequestLoginCodeHandler,
    VerifyLoginHandler,
    LogoutHandler,
    IssueEmergencyCodeHandler,
    OnUserDeactivated,
    { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
    { provide: VERIFICATION_CODE_REPOSITORY, useClass: PrismaVerificationCodeRepository },
    { provide: AUTH_IDENTITY_REPOSITORY, useClass: PrismaAuthIdentityRepository },
    { provide: CODE_HASHER, useClass: HmacCodeHasher },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [SessionService, IssueEmergencyCodeHandler],
})
export class AuthModule {}
