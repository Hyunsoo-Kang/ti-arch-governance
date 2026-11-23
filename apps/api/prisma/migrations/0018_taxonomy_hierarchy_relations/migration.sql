-- US7: 기술 카테고리 2단계·소분류 스펙 틀·기술 간 관계
-- 기존 항목 행의 카테고리 재분류는 seed(멱등)가 새 분류를 만든 뒤 수행한다.

-- CreateEnum
CREATE TYPE "TechnologyRelationKind" AS ENUM ('runs_on', 'provided_by', 'implements', 'succeeds');

-- AlterTable
ALTER TABLE "taxonomy_term" ADD COLUMN "parent_id" UUID,
ADD COLUMN "spec_template" JSONB;

ALTER TABLE "taxonomy_term" ADD CONSTRAINT "taxonomy_term_parent_not_self" CHECK ("parent_id" IS NULL OR "parent_id" <> "id");

-- CreateTable
CREATE TABLE "technology_relation" (
    "id" UUID NOT NULL,
    "from_id" UUID NOT NULL,
    "to_id" UUID NOT NULL,
    "kind" "TechnologyRelationKind" NOT NULL,
    "version_note" VARCHAR(100),
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "technology_relation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "technology_relation_not_self" CHECK ("from_id" <> "to_id")
);

-- CreateIndex
CREATE INDEX "technology_relation_to_idx" ON "technology_relation"("to_id");
CREATE UNIQUE INDEX "technology_relation_from_to_kind_key" ON "technology_relation"("from_id", "to_id", "kind");
CREATE INDEX "taxonomy_term_parent_idx" ON "taxonomy_term"("parent_id");

-- AddForeignKey
ALTER TABLE "taxonomy_term" ADD CONSTRAINT "taxonomy_term_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "taxonomy_term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "technology_relation" ADD CONSTRAINT "technology_relation_from_id_fkey" FOREIGN KEY ("from_id") REFERENCES "technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "technology_relation" ADD CONSTRAINT "technology_relation_to_id_fkey" FOREIGN KEY ("to_id") REFERENCES "technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
