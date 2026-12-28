import { PrinciplesModule } from '../principles/index.js'
import { ProjectOutlines } from './application/project-outlines.js'
import { OutlineContents } from './application/outline-contents.js'
import { OutlineContentStore } from './infrastructure/outline-content.store.js'
import { ProjectOutlineStore } from './infrastructure/project-outline.store.js'
import { ProposalShelfController } from './presentation/proposal-shelf.controller.js'
import { ProposalShelf } from './application/proposal-shelf.js'
import { ProjectOutlineController } from './presentation/project-outline.controller.js'
import { ResponseDrafter } from './application/response-drafter.js'
import { AdviceFollowUpQuery } from './application/follow-up.query.js'
import { Module } from '@nestjs/common'
import { CurrentStateReader } from './application/current-state.js'
import { ArtifactsModule } from '../artifacts/index.js'
import { BaselinesModule } from '../baselines/index.js'
import { ComplianceModule } from '../compliance/index.js'
import { DecisionsModule } from '../decisions/index.js'
import { GateReviewsModule } from '../gate-reviews/index.js'
import { InboxModule } from '../inbox/index.js'
import { TaxonomyModule } from '../taxonomy/index.js'
import { TechIntelModule } from '../tech-intel/index.js'
import { UsersModule } from '../users/index.js'
import { AdvisorTools } from './application/advisor-tools.js'
import { ChatContexts } from './application/chat-context.js'
import { ChatQueries } from './application/chat.queries.js'
import { ChatRunner } from './application/chat-runner.js'
import { ChatService } from './application/chat.service.js'
import { ChatVerifier } from './application/chat-verifier.js'
import { ChatController } from './presentation/chat.controller.js'
import { AgentRunner } from './application/agent-runner.js'
import { ArtifactDigests } from './application/artifact-digest.js'
import { CitationVerifier } from './application/citation-verifier.js'
import { ClaimSupportJudge } from './application/claim-support.js'
import { JudgeGate } from './application/judge-gate.js'
import { ScopeJudge } from './application/scope-judge.js'
import { CompliancePrejudgment } from './application/compliance-prejudgment.js'
import { DraftScoring } from './application/draft-scoring.js'
import { KnowledgeGapsQuery } from './application/knowledge-gaps.query.js'
import { SampleWriter } from './application/sample-writer.js'
import { GapStore } from './infrastructure/gap.store.js'
import { SampleStore } from './infrastructure/sample.store.js'
import { AdvisorInsightsController } from './presentation/insights.controller.js'
import { AdvisorJudgmentsController } from './presentation/judgments.controller.js'
import { DraftCheck } from './application/draft-check.js'
import { LayoutRunner } from './application/layout-runner.js'
import { RequestNotifier } from './application/request-notifier.js'
import { RequestQueries } from './application/request.queries.js'
import { RequestService } from './application/request.service.js'
import { TechnologyReview } from './application/technology-review.js'
import { TransferPolicy } from './application/transfer-policy.js'
import { ApplicationsService } from './application/applications.service.js'
import { ProposalAdrService } from './application/proposal-adr.service.js'
import { AttachmentsService } from './application/attachments.service.js'
import { AdvisorMetrics } from './application/metrics.js'
import { SettingsService } from './application/settings.service.js'
import { AdviceStore } from './infrastructure/advice.store.js'
import { AiSettingsStore } from './infrastructure/ai-settings.store.js'
import { ChatStore } from './infrastructure/chat.store.js'
import { DivisionDirectory } from './infrastructure/division-directory.js'
import { JudgmentStore } from './infrastructure/judgment.store.js'
import { RequestStore } from './infrastructure/request.store.js'
import { DraftCheckStep } from './application/agent/draft-check-step.js'
import { RequestProgress } from './application/agent/request-progress.js'
import { ResearchStep } from './application/agent/research-step.js'
import { ProposalStep } from './application/agent/proposal-step.js'
import { ProposalConstraints } from './application/proposal-constraints.js'
import { ProposalDocuments } from './application/proposal-documents.js'
import { ProposalFollowupQueries } from './application/proposal-followup.queries.js'
import { ProposalQueries } from './application/proposal.queries.js'
import { ProposalFollowupStore } from './infrastructure/proposal-followup.store.js'
import { ProposalStore } from './infrastructure/proposal.store.js'
import { ProposalController } from './presentation/proposal.controller.js'
import { ScopingStep } from './application/agent/scoping-step.js'
import { ChatMessages } from './application/chat-messages.js'
import { ChatTools } from './application/chat-tools.js'
import { RequestAccess } from './application/request-access.js'
import { AdminAiController } from './presentation/admin-ai.controller.js'
import { SupabaseStorage } from '../../shared/storage/supabase-storage.js'
import { AttachmentsController } from './presentation/attachments.controller.js'
import { AdvisorController, AdvisorDraftsController } from './presentation/advisor.controller.js'
import { APP_CONFIG } from '../../shared/config/config.module.js'
import type { AppConfig } from '../../shared/config/config.schema.js'
import { ADVISOR_MODEL, BACKGROUND_RUNNER, OBJECT_STORAGE } from './application/ports.js'
import { InlineRunner } from './infrastructure/inline-runner.js'
import { LocalStorage, NoStorage } from '../../shared/storage/local-storage.js'
import { ScriptedModel } from './infrastructure/scripted-model.js'
import { AiSdkModel } from './infrastructure/ai-sdk-model.js'
import { VercelRunner } from './infrastructure/vercel-runner.js'
import { NoJudge, TypeSafeJudge } from './infrastructure/typesafe-judge.js'
import { JUDGE } from './application/judge.js'
import { DevStorageController } from './presentation/dev-storage.controller.js'

/** AI 아키텍처 권고·초안 점검(007)과 모든 화면의 AI 채팅(008): 요청·에이전트 조사·인용 검증·첨부·출처·설정·채팅 */
@Module({
  imports: [
    ArtifactsModule,
    TechIntelModule,
    BaselinesModule,
    ComplianceModule,
    DecisionsModule,
    GateReviewsModule,
    InboxModule,
    PrinciplesModule,
    TaxonomyModule,
    UsersModule,
  ],
  controllers: [
    AdminAiController,
    AdvisorController,
    AdvisorDraftsController,
    AdvisorJudgmentsController,
    AdvisorInsightsController,
    AttachmentsController,
    ChatController,
    ProposalController,
    ProjectOutlineController,
    ProposalShelfController,
    DevStorageController,
  ],
  providers: [
    ResponseDrafter,
    ProjectOutlines,
    ProjectOutlineStore,
    OutlineContents,
    ProposalShelf,
    OutlineContentStore,
    AdviceFollowUpQuery,
    AdviceStore,
    CurrentStateReader,
    AiSettingsStore,
    ChatStore,
    DivisionDirectory,
    JudgmentStore,
    RequestStore,
    RequestAccess,
    RequestProgress,
    ScopingStep,
    ResearchStep,
    ProposalStep,
    ProposalConstraints,
    ProposalDocuments,
    ProposalQueries,
    ProposalStore,
    ProposalFollowupQueries,
    ProposalFollowupStore,
    DraftCheckStep,
    ChatMessages,
    ChatTools,
    ChatContexts,
    ChatQueries,
    ChatRunner,
    ChatService,
    ChatVerifier,
    AdvisorMetrics,
    SettingsService,
    ApplicationsService,
    ProposalAdrService,
    AttachmentsService,
    AdvisorTools,
    AgentRunner,
    ArtifactDigests,
    CitationVerifier,
    ClaimSupportJudge,
    JudgeGate,
    ScopeJudge,
    DraftCheck,
    DraftScoring,
    CompliancePrejudgment,
    LayoutRunner,
    RequestNotifier,
    RequestQueries,
    RequestService,
    SampleStore,
    SampleWriter,
    GapStore,
    KnowledgeGapsQuery,
    TechnologyReview,
    TransferPolicy,
    ScriptedModel,
    InlineRunner,
    {
      provide: ADVISOR_MODEL,
      inject: [APP_CONFIG, ScriptedModel],
      useFactory: (config: AppConfig, scripted: ScriptedModel) =>
        config.AI_PROVIDER === 'scripted'
          ? scripted
          : new AiSdkModel({
              anthropic: config.ANTHROPIC_API_KEY,
              google: config.GOOGLE_GENERATIVE_AI_API_KEY,
            }),
    },
    {
      provide: JUDGE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        config.AI_PROVIDER === 'scripted' ? new NoJudge() : new TypeSafeJudge(config.TYPESAFE_API_KEY),
    },
    {
      provide: OBJECT_STORAGE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        config.OBJECT_STORAGE === 'local'
          ? new LocalStorage(config)
          : config.OBJECT_STORAGE === 'supabase' && config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY
            ? new SupabaseStorage(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
            : new NoStorage(),
    },
    {
      provide: BACKGROUND_RUNNER,
      inject: [InlineRunner],
      useFactory: (inline: InlineRunner) => (process.env['VERCEL'] ? new VercelRunner() : inline),
    },
  ],
  exports: [JudgeGate, SampleWriter, AdviceFollowUpQuery],
})
export class AdvisorModule {}
