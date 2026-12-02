-- 011 보정 판정: ADR 점검 항목별 점수(US3), 컴플라이언스 사전 판정 제안(US4)
-- CreateTable
CREATE TABLE "ai_draft_score" (
    "request_id" UUID NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "overall" DOUBLE PRECISION NOT NULL,
    "dimensions" JSONB NOT NULL,
    "conflict" DOUBLE PRECISION,
    "latency_ms" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_draft_score_pkey" PRIMARY KEY ("request_id")
);

-- CreateTable
CREATE TABLE "ai_compliance_suggestion" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "item_key" VARCHAR(12) NOT NULL,
    "choice" VARCHAR(20) NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "probabilities" JSONB NOT NULL,
    "evidence_support" DOUBLE PRECISION,
    "model" VARCHAR(80) NOT NULL,
    "requested_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_compliance_suggestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_compliance_suggestion_version_idx" ON "ai_compliance_suggestion"("version_id", "created_at");

