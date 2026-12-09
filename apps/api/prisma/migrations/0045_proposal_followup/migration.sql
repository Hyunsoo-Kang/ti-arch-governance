-- 055 제안 초안 팔로업: 가정·질문 상태, 확정판
-- CreateTable
CREATE TABLE "ai_proposal_item" (
    "request_id" UUID NOT NULL,
    "key" VARCHAR(10) NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "status" VARCHAR(12) NOT NULL,
    "content" VARCHAR(1000),
    "document_id" UUID,
    "note" VARCHAR(500),
    "applied_status" VARCHAR(12) NOT NULL DEFAULT 'open',
    "applied_content" VARCHAR(1000),
    "applied_at" TIMESTAMPTZ,
    "updated_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_proposal_item_pkey" PRIMARY KEY ("request_id","key")
);

-- CreateTable
CREATE TABLE "ai_proposal_release" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "note" VARCHAR(500) NOT NULL DEFAULT '',
    "section_ids" UUID[],
    "matrix" JSONB NOT NULL DEFAULT '[]',
    "findings" JSONB NOT NULL DEFAULT '[]',
    "items" JSONB NOT NULL DEFAULT '[]',
    "warnings" JSONB NOT NULL DEFAULT '{}',
    "finalized_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_proposal_release_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_proposal_release_number_key" ON "ai_proposal_release"("request_id", "number");

-- AddForeignKey
ALTER TABLE "ai_proposal_item" ADD CONSTRAINT "ai_proposal_item_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_proposal_release" ADD CONSTRAINT "ai_proposal_release_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 상태 값: 가정은 open·confirmed·changed·rejected, 질문은 open·answered·dropped
ALTER TABLE "ai_proposal_item" ADD CONSTRAINT "ai_proposal_item_status_check" CHECK (
  ("kind" = 'assumption' AND "status" IN ('open', 'confirmed', 'changed', 'rejected')
    AND "applied_status" IN ('open', 'confirmed', 'changed', 'rejected'))
  OR ("kind" = 'question' AND "status" IN ('open', 'answered', 'dropped')
    AND "applied_status" IN ('open', 'answered', 'dropped'))
);
ALTER TABLE "ai_proposal_release" ADD CONSTRAINT "ai_proposal_release_number_check" CHECK ("number" >= 1);
