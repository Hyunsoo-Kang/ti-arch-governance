import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common'
import { AdvisorModule } from './modules/advisor/index.js'
import { ArtifactsModule } from './modules/artifacts/index.js'
import { AuditModule } from './modules/audit/index.js'
import { AuthModule } from './modules/auth/index.js'
import { InboxModule } from './modules/inbox/index.js'
import { BaselinesModule } from './modules/baselines/index.js'
import { ComplianceModule } from './modules/compliance/index.js'
import { DecisionsModule } from './modules/decisions/index.js'
import { GateReviewsModule } from './modules/gate-reviews/index.js'
import { PrinciplesModule } from './modules/principles/index.js'
import { ProjectsModule } from './modules/projects/index.js'
import { SearchModule } from './modules/search/index.js'
import { TaxonomyModule } from './modules/taxonomy/index.js'
import { SystemStackModule } from './modules/system-stack/index.js'
import { DailyBatchModule } from './modules/daily-batch/index.js'
import { TechIntelModule } from './modules/tech-intel/index.js'
import { UsersModule } from './modules/users/index.js'
import { ConfigModule } from './shared/config/config.module.js'
import { EventsModule } from './shared/events/in-process-dispatcher.js'
import { CryptoModule } from './shared/crypto/crypto.module.js'
import { MailModule } from './shared/mail/mail.module.js'
import { SmsModule } from './shared/sms/sms.module.js'
import { HealthModule } from './shared/health/health.module.js'
import { OriginMiddleware } from './shared/http/origin.middleware.js'
import { PrismaModule } from './shared/prisma/prisma.module.js'
import { ScopeModule } from './shared/scope/scope.module.js'
import { TraceMiddleware } from './shared/request-context/trace.middleware.js'

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    ScopeModule,
    EventsModule,
    CryptoModule,
    MailModule,
    SmsModule,
    AuditModule,
    InboxModule,
    UsersModule,
    AuthModule,
    ArtifactsModule,
    SearchModule,
    TaxonomyModule,
    TechIntelModule,
    SystemStackModule,
    DailyBatchModule,
    PrinciplesModule,
    BaselinesModule,
    DecisionsModule,
    GateReviewsModule,
    ComplianceModule,
    AdvisorModule,
    ProjectsModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TraceMiddleware, OriginMiddleware).forRoutes('*path')
  }
}
