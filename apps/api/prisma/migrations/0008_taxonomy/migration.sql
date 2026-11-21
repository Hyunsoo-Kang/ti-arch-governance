-- CreateEnum
CREATE TYPE "TaxonomyScheme" AS ENUM ('architect_area', 'tech_category');

-- CreateTable
CREATE TABLE "taxonomy_term" (
    "id" UUID NOT NULL,
    "scheme" "TaxonomyScheme" NOT NULL,
    "code" TEXT NOT NULL,
    "label" VARCHAR(50) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "taxonomy_term_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tag" (
    "id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artifact_term" (
    "artifact_id" UUID NOT NULL,
    "term_id" UUID NOT NULL,

    CONSTRAINT "artifact_term_pkey" PRIMARY KEY ("artifact_id","term_id")
);

-- CreateTable
CREATE TABLE "artifact_tag" (
    "artifact_id" UUID NOT NULL,
    "tag_id" UUID NOT NULL,

    CONSTRAINT "artifact_tag_pkey" PRIMARY KEY ("artifact_id","tag_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "taxonomy_term_scheme_code_key" ON "taxonomy_term"("scheme", "code");

-- CreateIndex
CREATE UNIQUE INDEX "tag_name_key" ON "tag"("name");

-- CreateIndex
CREATE INDEX "tag_name_trgm" ON "tag" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "artifact_term_term_idx" ON "artifact_term"("term_id");

-- CreateIndex
CREATE INDEX "artifact_tag_tag_idx" ON "artifact_tag"("tag_id");

-- AddForeignKey
ALTER TABLE "artifact_term" ADD CONSTRAINT "artifact_term_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_term" ADD CONSTRAINT "artifact_term_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "taxonomy_term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_tag" ADD CONSTRAINT "artifact_tag_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_tag" ADD CONSTRAINT "artifact_tag_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 분류 값은 사용 중지만 하고 지우지 않는다(FR-028)
CREATE TRIGGER taxonomy_term_no_delete BEFORE DELETE ON "taxonomy_term"
  FOR EACH ROW EXECUTE FUNCTION artifact_no_delete();
