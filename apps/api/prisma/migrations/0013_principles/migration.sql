-- CreateEnum
CREATE TYPE "PrincipleRequestKind" AS ENUM ('approve', 'deprecate');

-- CreateEnum
CREATE TYPE "PrincipleRequestStatus" AS ENUM ('open', 'approved', 'rejected', 'withdrawn');

-- CreateEnum
CREATE TYPE "PrincipleDecision" AS ENUM ('pending', 'approved', 'rejected');

-- CreateTable
CREATE TABLE "principle" (
    "artifact_id" UUID NOT NULL,
    "catalog_rank" DECIMAL(30,15),
    "replaced_by_artifact_id" UUID,

    CONSTRAINT "principle_pkey" PRIMARY KEY ("artifact_id")
);

-- CreateTable
CREATE TABLE "principle_version_editor" (
    "version_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "first_saved_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "principle_version_editor_pkey" PRIMARY KEY ("version_id","user_id")
);

-- CreateTable
CREATE TABLE "principle_review_request" (
    "id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "kind" "PrincipleRequestKind" NOT NULL,
    "status" "PrincipleRequestStatus" NOT NULL DEFAULT 'open',
    "reason" VARCHAR(2000),
    "replacement_artifact_id" UUID,
    "requested_by" UUID NOT NULL,
    "requested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMPTZ,

    CONSTRAINT "principle_review_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "principle_reviewer" (
    "request_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "decision" "PrincipleDecision" NOT NULL DEFAULT 'pending',
    "comment" VARCHAR(2000),
    "decided_at" TIMESTAMPTZ,
    "added_by" UUID NOT NULL,
    "added_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_at" TIMESTAMPTZ,

    CONSTRAINT "principle_reviewer_pkey" PRIMARY KEY ("request_id","user_id")
);

-- CreateIndex
CREATE INDEX "principle_catalog_rank_idx" ON "principle"("catalog_rank");

-- CreateIndex
CREATE INDEX "principle_review_request_version_idx" ON "principle_review_request"("version_id", "requested_at");

-- CreateIndex
CREATE INDEX "principle_reviewer_user_idx" ON "principle_reviewer"("user_id", "decision");

-- AddForeignKey
ALTER TABLE "principle" ADD CONSTRAINT "principle_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "principle" ADD CONSTRAINT "principle_replaced_by_artifact_id_fkey" FOREIGN KEY ("replaced_by_artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "principle_version_editor" ADD CONSTRAINT "principle_version_editor_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "principle_review_request" ADD CONSTRAINT "principle_review_request_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "principle_reviewer" ADD CONSTRAINT "principle_reviewer_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "principle_review_request"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- 버전마다 열린 검토 요청은 하나다(data-model.md PrincipleReviewRequest)
CREATE UNIQUE INDEX "principle_review_request_open_key" ON "principle_review_request"("version_id") WHERE "status" = 'open';
