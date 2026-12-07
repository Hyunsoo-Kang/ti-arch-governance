-- 047 AI 예시 문장 묶음(채팅 예시 질문·입력 안내·권고 요구사항 예시). 추가만 하므로 배포 전후 어느 쪽에 적용해도 된다

-- CreateTable
CREATE TABLE "ai_sample_pool" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "samples" JSONB NOT NULL DEFAULT '{}',
    "provider" "AiProvider",
    "model" VARCHAR(80),
    "generated_at" TIMESTAMPTZ,

    CONSTRAINT "ai_sample_pool_pkey" PRIMARY KEY ("id")
);

-- 한 행만
ALTER TABLE "ai_sample_pool" ADD CONSTRAINT "ai_sample_pool_single_row" CHECK ("id" = 1);
