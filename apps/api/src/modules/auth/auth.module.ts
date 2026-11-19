import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { UsersModule } from '../users/index'
import { SESSION_REPOSITORY } from './application/session.repository'
import { SessionService } from './application/session.service'
import { PrismaSessionRepository } from './infrastructure/prisma-session.repository'
import { SessionGuard } from './presentation/session.guard'

@Module({
  imports: [UsersModule],
  providers: [
    SessionService,
    { provide: SESSION_REPOSITORY, useClass: PrismaSessionRepository },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [SessionService],
})
export class AuthModule {}
