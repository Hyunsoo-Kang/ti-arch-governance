-- 054 기술 아키텍처 제안 초안. enum 값 추가와 새 표만 있으므로 배포 전후 어느 쪽에 적용해도 된다

-- AlterEnum
ALTER TYPE "AiAdviceStage" ADD VALUE IF NOT EXISTS 'proposal';

-- AlterEnum
ALTER TYPE "AiAgentPhase" ADD VALUE IF NOT EXISTS 'proposal';

-- AlterEnum
ALTER TYPE "AiRequestKind" ADD VALUE IF NOT EXISTS 'proposal';

-- CreateEnum
CREATE TYPE "AiProposalSectionStatus" AS ENUM ('writing', 'ready', 'failed');

-- CreateTable
CREATE TABLE "ai_request_document" (
    "request_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,
    "send_mode" "AiSendMode" NOT NULL,
    "confirmed_unmasked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ai_request_document_pkey" PRIMARY KEY ("request_id","document_id")
);

-- CreateTable
CREATE TABLE "ai_proposal" (
    "request_id" UUID NOT NULL,
    "strategy_note" VARCHAR(2000) NOT NULL DEFAULT '',
    "outline" JSONB NOT NULL DEFAULT '{}',
    "matrix" JSONB NOT NULL DEFAULT '[]',
    "findings" JSONB NOT NULL DEFAULT '[]',
    "checked_at" TIMESTAMPTZ,

    CONSTRAINT "ai_proposal_pkey" PRIMARY KEY ("request_id")
);

-- CreateTable
CREATE TABLE "ai_proposal_section" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "key" VARCHAR(40) NOT NULL,
    "position" SMALLINT NOT NULL,
    "revision" INTEGER NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "requirement_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "technologies" JSONB NOT NULL DEFAULT '[]',
    "matrix" JSONB NOT NULL DEFAULT '[]',
    "citations" JSONB NOT NULL DEFAULT '[]',
    "status" "AiProposalSectionStatus" NOT NULL DEFAULT 'writing',
    "failure" VARCHAR(300),
    "instruction" VARCHAR(500),
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_proposal_section_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_request_document_document_idx" ON "ai_request_document"("document_id");

-- CreateIndex
CREATE INDEX "ai_proposal_section_latest_idx" ON "ai_proposal_section"("request_id", "key", "revision" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ai_proposal_section_revision_key" ON "ai_proposal_section"("request_id", "key", "revision");

-- AddForeignKey
ALTER TABLE "ai_request_document" ADD CONSTRAINT "ai_request_document_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_request_document" ADD CONSTRAINT "ai_request_document_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "project_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_proposal" ADD CONSTRAINT "ai_proposal_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_proposal_section" ADD CONSTRAINT "ai_proposal_section_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 판은 1부터
ALTER TABLE "ai_proposal_section" ADD CONSTRAINT "ai_proposal_section_revision_check" CHECK ("revision" >= 1);
