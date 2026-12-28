-- 072 제안서 목차와 AI 목차 초안(추가만)
-- CreateEnum
CREATE TYPE "project_outline_draft_status" AS ENUM ('running', 'ready', 'failed');

-- CreateTable
CREATE TABLE "project_outline" (
    "project_id" UUID NOT NULL,
    "body" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_outline_pkey" PRIMARY KEY ("project_id")
);

-- CreateTable
CREATE TABLE "project_outline_draft" (
    "project_id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "status" "project_outline_draft_status" NOT NULL DEFAULT 'running',
    "body" JSONB,
    "document_title" VARCHAR(120),
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_outline_draft_pkey" PRIMARY KEY ("project_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_outline_draft_run_key" ON "project_outline_draft"("run_id");

-- AddForeignKey
ALTER TABLE "project_outline" ADD CONSTRAINT "project_outline_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_outline_draft" ADD CONSTRAINT "project_outline_draft_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
