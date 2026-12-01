-- 007: AI 아키텍처 권고·초안 점검(data-model AiRequest, AiAttachment, AiToolCall, AiAdvice, AiDraftFinding,
-- AiApplication, AiSettings, AiDivisionPolicy). 요구사항은 가린 뒤에만 저장하고, 제공자 키는 DB에 두지 않는다.

-- CreateEnum
CREATE TYPE "AiRequestKind" AS ENUM ('advice', 'draft_check');

-- CreateEnum
CREATE TYPE "AiRequestStatus" AS ENUM ('queued', 'scoping', 'awaiting_scope', 'researching', 'verifying', 'completed', 'failed', 'canceled');

-- CreateEnum
CREATE TYPE "AiFailure" AS ENUM ('timeout', 'provider_error', 'invalid_output');

-- CreateEnum
CREATE TYPE "AiFeedback" AS ENUM ('helpful', 'not_helpful');

-- CreateEnum
CREATE TYPE "AiMediaType" AS ENUM ('pdf', 'docx', 'pptx', 'png', 'jpeg');

-- CreateEnum
CREATE TYPE "AiSendMode" AS ENUM ('original', 'masked_text');

-- CreateEnum
CREATE TYPE "AiAttachmentStatus" AS ENUM ('uploaded', 'ready', 'rejected');

-- CreateEnum
CREATE TYPE "AiAgentPhase" AS ENUM ('scoping', 'research');

-- CreateEnum
CREATE TYPE "AiFindingCategory" AS ENUM ('baseline_conflict', 'missing_ground', 'weak_answer', 'design_mismatch', 'weak_alternatives');

-- CreateEnum
CREATE TYPE "AiFindingSource" AS ENUM ('system', 'ai');

-- CreateEnum
CREATE TYPE "AiFindingResolution" AS ENUM ('open', 'applied', 'dismissed');

-- CreateEnum
CREATE TYPE "AiApplicationAction" AS ENUM ('adr_draft_created', 'ground_added');

-- CreateEnum
CREATE TYPE "AiProvider" AS ENUM ('anthropic', 'google');

-- CreateTable
CREATE TABLE "ai_request" (
    "id" UUID NOT NULL,
    "kind" "AiRequestKind" NOT NULL,
    "requester_id" UUID NOT NULL,
    "status" "AiRequestStatus" NOT NULL DEFAULT 'queued',
    "failure" "AiFailure",
    "requirement_text" TEXT NOT NULL DEFAULT '',
    "redactions" JSONB NOT NULL DEFAULT '{}',
    "division_id" UUID,
    "project_id" UUID,
    "system_id" UUID,
    "areas" "ArchitectArea"[] DEFAULT ARRAY[]::"ArchitectArea"[],
    "proposed_scope" JSONB,
    "target_version_id" UUID,
    "input_hash" CHAR(64) NOT NULL,
    "regenerate_of" UUID,
    "provider" VARCHAR(20),
    "model" VARCHAR(80),
    "prompt_version" VARCHAR(20) NOT NULL DEFAULT '',
    "fallback_used" BOOLEAN NOT NULL DEFAULT false,
    "tool_call_count" INTEGER NOT NULL DEFAULT 0,
    "limit_reached" BOOLEAN NOT NULL DEFAULT false,
    "grounds_as_of" TIMESTAMPTZ,
    "excluded_by_policy" INTEGER NOT NULL DEFAULT 0,
    "last_progress_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ,
    "finished_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feedback" "AiFeedback",
    "feedback_comment" VARCHAR(500),
    "feedback_at" TIMESTAMPTZ,

CONSTRAINT "ai_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_attachment" (
    "id" UUID NOT NULL,
    "request_id" UUID,
    "uploader_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "file_name" VARCHAR(200) NOT NULL,
    "media_type" "AiMediaType" NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "page_count" INTEGER,
    "sha256" CHAR(64),
    "has_images" BOOLEAN NOT NULL DEFAULT false,
    "text_redactions" JSONB NOT NULL DEFAULT '{}',
    "pdf_text_personal" BOOLEAN NOT NULL DEFAULT false,
    "send_mode" "AiSendMode" NOT NULL DEFAULT 'original',
    "confirmed_unmasked" BOOLEAN NOT NULL DEFAULT false,
    "status" "AiAttachmentStatus" NOT NULL DEFAULT 'uploaded',
    "reject_reason" VARCHAR(40),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "ai_attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_tool_call" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "phase" "AiAgentPhase" NOT NULL,
    "tool" VARCHAR(40) NOT NULL,
    "args" JSONB NOT NULL DEFAULT '{}',
    "returned_citations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "excluded_by_policy" INTEGER NOT NULL DEFAULT 0,
    "truncated" BOOLEAN NOT NULL DEFAULT false,
    "duration_ms" INTEGER NOT NULL DEFAULT 0,
    "error" VARCHAR(300),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "ai_tool_call_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_advice" (
    "request_id" UUID NOT NULL,
    "body" JSONB NOT NULL,
    "citation_total" INTEGER NOT NULL DEFAULT 0,
    "citation_verified" INTEGER NOT NULL DEFAULT 0,
    "citation_removed" INTEGER NOT NULL DEFAULT 0,

CONSTRAINT "ai_advice_pkey" PRIMARY KEY ("request_id")
);

-- CreateTable
CREATE TABLE "ai_draft_finding" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "category" "AiFindingCategory" NOT NULL,
    "source" "AiFindingSource" NOT NULL,
    "location" VARCHAR(40) NOT NULL,
    "message" VARCHAR(800) NOT NULL,
    "citations" JSONB NOT NULL DEFAULT '[]',
    "suggested_ground" TEXT,
    "resolution" "AiFindingResolution" NOT NULL DEFAULT 'open',
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ,

CONSTRAINT "ai_draft_finding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_application" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "action" "AiApplicationAction" NOT NULL,
    "target_version_id" UUID NOT NULL,
    "claim_keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "citation" TEXT,
    "actor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "ai_application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "primary_provider" "AiProvider" NOT NULL DEFAULT 'anthropic',
    "primary_model" VARCHAR(80) NOT NULL DEFAULT 'claude-sonnet-5-5',
    "fallback_provider" "AiProvider",
    "fallback_model" VARCHAR(80),
    "daily_limit" INTEGER NOT NULL DEFAULT 20,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updated_by" UUID,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "ai_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_division_policy" (
    "division_id" UUID NOT NULL,
    "external_transfer" BOOLEAN NOT NULL DEFAULT true,
    "updated_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

CONSTRAINT "ai_division_policy_pkey" PRIMARY KEY ("division_id")
);

-- CreateIndex
CREATE INDEX "ai_request_requester_idx" ON "ai_request"("requester_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_request_target_idx" ON "ai_request"("target_version_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_request_input_hash_idx" ON "ai_request"("input_hash", "finished_at");

-- CreateIndex
CREATE INDEX "ai_request_active_idx" ON "ai_request"("status") WHERE (finished_at IS NULL);

-- CreateIndex
CREATE UNIQUE INDEX "ai_attachment_storage_key_key" ON "ai_attachment"("storage_key");

-- CreateIndex
CREATE INDEX "ai_attachment_request_idx" ON "ai_attachment"("request_id");

-- CreateIndex
CREATE INDEX "ai_attachment_uploader_idx" ON "ai_attachment"("uploader_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_tool_call_request_seq_key" ON "ai_tool_call"("request_id", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "ai_draft_finding_request_seq_key" ON "ai_draft_finding"("request_id", "seq");

-- CreateIndex
CREATE INDEX "ai_application_target_idx" ON "ai_application"("target_version_id");

-- CreateIndex
CREATE INDEX "ai_application_request_idx" ON "ai_application"("request_id");

-- AddForeignKey
ALTER TABLE "ai_request" ADD CONSTRAINT "ai_request_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_request" ADD CONSTRAINT "ai_request_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_request" ADD CONSTRAINT "ai_request_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_request" ADD CONSTRAINT "ai_request_target_version_id_fkey" FOREIGN KEY ("target_version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_request" ADD CONSTRAINT "ai_request_regenerate_of_fkey" FOREIGN KEY ("regenerate_of") REFERENCES "ai_request"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_attachment" ADD CONSTRAINT "ai_attachment_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_tool_call" ADD CONSTRAINT "ai_tool_call_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_advice" ADD CONSTRAINT "ai_advice_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_draft_finding" ADD CONSTRAINT "ai_draft_finding_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_application" ADD CONSTRAINT "ai_application_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_application" ADD CONSTRAINT "ai_application_target_version_id_fkey" FOREIGN KEY ("target_version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_division_policy" ADD CONSTRAINT "ai_division_policy_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- data-model 제약: 요구사항 3만 자, 첨부 20MB, 하루 한도 1~200, 설정은 한 행
ALTER TABLE "ai_request" ADD CONSTRAINT "ai_request_requirement_length" CHECK (char_length("requirement_text") <= 30000);
ALTER TABLE "ai_attachment" ADD CONSTRAINT "ai_attachment_size" CHECK ("size_bytes" > 0 AND "size_bytes" <= 20971520);
ALTER TABLE "ai_settings" ADD CONSTRAINT "ai_settings_daily_limit" CHECK ("daily_limit" BETWEEN 1 AND 200);
ALTER TABLE "ai_settings" ADD CONSTRAINT "ai_settings_single_row" CHECK ("id" = 1);

-- 기본 설정 행(data-model AiSettings 기본값)
INSERT INTO "ai_settings" ("id", "updated_at") VALUES (1, now()) ON CONFLICT DO NOTHING;
