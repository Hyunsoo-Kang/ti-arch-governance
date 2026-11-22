-- 공유 기술 목록(B4). 같은 기술 판정은 normalized_name·normalized_aliases로 한다.
CREATE TABLE "technology" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "normalized_name" VARCHAR(120) NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "normalized_aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "default_category_id" UUID NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "merged_into_id" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "technology_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "technology_not_self_merged" CHECK ("merged_into_id" IS NULL OR "merged_into_id" <> "id")
);

CREATE UNIQUE INDEX "technology_normalized_name_key" ON "technology"("normalized_name");
CREATE INDEX "technology_normalized_aliases_idx" ON "technology" USING GIN ("normalized_aliases");
CREATE INDEX "technology_name_trgm" ON "technology" USING GIN ("name" gin_trgm_ops);

ALTER TABLE "technology" ADD CONSTRAINT "technology_default_category_id_fkey" FOREIGN KEY ("default_category_id") REFERENCES "taxonomy_term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "technology" ADD CONSTRAINT "technology_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
