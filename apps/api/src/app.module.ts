import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common'
import { AuditModule } from './modules/audit/index'
import { AuthModule } from './modules/auth/index'
import { InboxModule } from './modules/inbox/index'
import { UsersModule } from './modules/users/index'
import { ConfigModule } from './shared/config/config.module'
import { EventsModule } from './shared/events/in-process-dispatcher'
import { CryptoModule } from './shared/crypto/crypto.module'
import { MailModule } from './shared/mail/mail.module'
import { SmsModule } from './shared/sms/sms.module'
import { OriginMiddleware } from './shared/http/origin.middleware'
import { PrismaModule } from './shared/prisma/prisma.module'
import { TraceMiddleware } from './shared/request-context/trace.middleware'

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    EventsModule,
    CryptoModule,
    MailModule,
    SmsModule,
    AuditModule,
    InboxModule,
    UsersModule,
    AuthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TraceMiddleware, OriginMiddleware).forRoutes('*path')
  }
}
