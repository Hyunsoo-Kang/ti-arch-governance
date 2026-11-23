-- 004: 대상 시스템 공유 목록(data-model System)
-- CreateTable
CREATE TABLE "system" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "normalized_name" VARCHAR(80) NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "normalized_aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "division_id" UUID NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "merged_into_id" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "system_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "system_normalized_name_key" ON "system"("normalized_name");

-- CreateIndex
CREATE INDEX "system_normalized_aliases_idx" ON "system" USING GIN ("normalized_aliases");

-- CreateIndex
CREATE INDEX "system_name_trgm" ON "system" USING GIN ("name" gin_trgm_ops);

-- AddForeignKey
ALTER TABLE "system" ADD CONSTRAINT "system_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system" ADD CONSTRAINT "system_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "system" ADD CONSTRAINT "system_not_self_merge" CHECK ("merged_into_id" IS NULL OR "merged_into_id" <> "id");
