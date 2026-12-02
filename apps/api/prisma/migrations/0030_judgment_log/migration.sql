-- 011 보정 판정 호출 기록(FR-004): 지표용. 판정 값은 각 결과(권고·채팅·요청 범위)에 둔다
-- CreateTable
CREATE TABLE "ai_judgment" (
    "id" UUID NOT NULL,
    "feature" VARCHAR(20) NOT NULL,
    "purpose" VARCHAR(20) NOT NULL,
    "actor_id" UUID NOT NULL,
    "target_type" VARCHAR(40),
    "target_id" VARCHAR(80),
    "ok" BOOLEAN NOT NULL,
    "model" VARCHAR(80),
    "questions" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER NOT NULL DEFAULT 0,
    "input_tokens" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_judgment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_judgment_created_idx" ON "ai_judgment"("created_at");
