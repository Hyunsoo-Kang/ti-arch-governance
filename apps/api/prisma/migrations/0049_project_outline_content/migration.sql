-- 072 제안서 목차 항목별 내용: 캐치프레이즈와 장표(추가만)
-- CreateTable
CREATE TABLE "project_outline_content" (
    "project_id" UUID NOT NULL,
    "row_id" VARCHAR(40) NOT NULL,
    "status" "project_outline_draft_status" NOT NULL DEFAULT 'ready',
    "run_id" UUID,
    "started_at" TIMESTAMPTZ,
    "body" JSONB,
    "previous" JSONB,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updated_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_outline_content_pkey" PRIMARY KEY ("project_id","row_id")
);

-- AddForeignKey
ALTER TABLE "project_outline_content" ADD CONSTRAINT "project_outline_content_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
