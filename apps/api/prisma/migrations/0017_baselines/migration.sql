-- 기준선 모듈(003). 항목 조회용 행(B3), 퇴출 기한 알림(B10), 기존 BSL 본문 변환(B14).
CREATE TYPE "BaselineLevel" AS ENUM ('standard', 'allowed', 'assess', 'sunset', 'prohibited');

CREATE TABLE "baseline" (
    "artifact_id" UUID NOT NULL,
    "next_item_no" INTEGER NOT NULL DEFAULT 1,
    "replaced_by_artifact_id" UUID,

    CONSTRAINT "baseline_pkey" PRIMARY KEY ("artifact_id"),
    CONSTRAINT "baseline_next_item_no_positive" CHECK ("next_item_no" >= 1)
);

CREATE TABLE "baseline_item" (
    "version_id" UUID NOT NULL,
    "item_no" INTEGER NOT NULL,
    "technology_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "min_version" VARCHAR(20),
    "max_version" VARCHAR(20),
    "min_key" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "max_key" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "level" "BaselineLevel" NOT NULL,
    "sunset_on" DATE,
    "replacement_no" INTEGER,
    "position" INTEGER NOT NULL,

    CONSTRAINT "baseline_item_pkey" PRIMARY KEY ("version_id","item_no"),
    CONSTRAINT "baseline_item_sunset_only_when_sunset" CHECK ("sunset_on" IS NULL OR "level" = 'sunset')
);

CREATE TABLE "baseline_sunset_notice" (
    "version_id" UUID NOT NULL,
    "item_no" INTEGER NOT NULL,
    "notified_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "baseline_sunset_notice_pkey" PRIMARY KEY ("version_id","item_no")
);

CREATE INDEX "baseline_item_technology_idx" ON "baseline_item"("technology_id");
CREATE INDEX "baseline_item_category_level_idx" ON "baseline_item"("category_id", "level");
CREATE INDEX "baseline_item_level_sunset_idx" ON "baseline_item"("level", "sunset_on");

ALTER TABLE "baseline" ADD CONSTRAINT "baseline_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "baseline" ADD CONSTRAINT "baseline_replaced_by_artifact_id_fkey" FOREIGN KEY ("replaced_by_artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "baseline_item" ADD CONSTRAINT "baseline_item_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "baseline_item" ADD CONSTRAINT "baseline_item_technology_id_fkey" FOREIGN KEY ("technology_id") REFERENCES "technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "baseline_item" ADD CONSTRAINT "baseline_item_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "taxonomy_term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 기존 BSL(커널 일반 API로 만든 것, 본문 { text })을 새 baseline@1 구조로 바꾼다. 항목은 비어 있다(B14).
-- 승인 버전은 불변이지만 본문 형식만 옮기는 일회성 이전이며 내용(text → overview)은 그대로다.
ALTER TABLE "artifact_version" DISABLE TRIGGER "artifact_version_body_immutable";

UPDATE "artifact_version" v
SET "body" = jsonb_build_object(
      'overview', COALESCE(v."body"->>'text', ''),
      'scope', (
        SELECT CASE
          WHEN bool_or(d."code" = 'COMMON') THEN jsonb_build_object('kind', 'common')
          ELSE jsonb_build_object('kind', 'divisions', 'codes', jsonb_agg(d."code" ORDER BY d."code"))
        END
        FROM "artifact_division" ad JOIN "division" d ON d."id" = ad."division_id"
        WHERE ad."artifact_id" = v."artifact_id"
      ),
      'items', '[]'::jsonb
    ),
    "body_schema" = 'baseline@1'
FROM "artifact" a
WHERE a."id" = v."artifact_id" AND a."type" = 'BSL' AND NOT (v."body" ? 'items');

ALTER TABLE "artifact_version" ENABLE TRIGGER "artifact_version_body_immutable";

INSERT INTO "baseline" ("artifact_id")
SELECT a."id" FROM "artifact" a WHERE a."type" = 'BSL'
ON CONFLICT DO NOTHING;
