-- CreateEnum
CREATE TYPE "ArtifactType" AS ENUM ('PRN', 'BSL', 'ADR', 'REV', 'CMP');

-- CreateEnum
CREATE TYPE "ArtifactLifecycle" AS ENUM ('active', 'deprecated');

-- CreateEnum
CREATE TYPE "VersionStatus" AS ENUM ('draft', 'in_review', 'approved', 'rejected', 'waived', 'superseded', 'deprecated');

-- CreateEnum
CREATE TYPE "ReferenceRelation" AS ENUM ('grounds', 'applies', 'supersedes', 'relates');

-- CreateTable
CREATE TABLE "artifact" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "type" "ArtifactType" NOT NULL,
    "architect_area" "ArchitectArea",
    "division_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "lifecycle" "ArtifactLifecycle" NOT NULL DEFAULT 'active',
    "latest_version_no" INTEGER NOT NULL,
    "approved_version_no" INTEGER,
    "search_title" TEXT NOT NULL,
    "approved_title" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "artifact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artifact_version" (
    "id" UUID NOT NULL,
    "artifact_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "summary" VARCHAR(1000) NOT NULL,
    "body" JSONB NOT NULL,
    "body_schema" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ,
    "needs_review_since" TIMESTAMPTZ,
    "supersedes_version_id" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "artifact_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artifact_participant" (
    "version_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "artifact_participant_pkey" PRIMARY KEY ("version_id","user_id")
);

-- CreateTable
CREATE TABLE "artifact_reference" (
    "id" UUID NOT NULL,
    "from_version_id" UUID NOT NULL,
    "to_artifact_id" UUID NOT NULL,
    "to_version_no" INTEGER NOT NULL,
    "relation" "ReferenceRelation" NOT NULL,
    "needs_review" BOOLEAN NOT NULL DEFAULT false,
    "flagged_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artifact_reference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "id_counter" (
    "type" "ArtifactType" NOT NULL,
    "architect_area" TEXT NOT NULL,
    "next" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "id_counter_pkey" PRIMARY KEY ("type","architect_area")
);

-- CreateIndex
CREATE UNIQUE INDEX "artifact_code_key" ON "artifact"("code");

-- CreateIndex
CREATE INDEX "artifact_division_type_idx" ON "artifact"("division_id", "type");

-- CreateIndex
CREATE INDEX "artifact_search_title_trgm" ON "artifact" USING GIN ("search_title" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "artifact_approved_title_trgm" ON "artifact" USING GIN ("approved_title" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "artifact_version_artifact_id_version_no_key" ON "artifact_version"("artifact_id", "version_no");

-- CreateIndex
CREATE INDEX "artifact_participant_user_idx" ON "artifact_participant"("user_id");

-- CreateIndex
CREATE INDEX "artifact_reference_target_idx" ON "artifact_reference"("to_artifact_id");

-- CreateIndex
CREATE UNIQUE INDEX "artifact_reference_from_version_id_to_artifact_id_relation_key" ON "artifact_reference"("from_version_id", "to_artifact_id", "relation");

-- AddForeignKey
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_version" ADD CONSTRAINT "artifact_version_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_participant" ADD CONSTRAINT "artifact_participant_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_reference" ADD CONSTRAINT "artifact_reference_from_version_id_fkey" FOREIGN KEY ("from_version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_reference" ADD CONSTRAINT "artifact_reference_to_artifact_id_fkey" FOREIGN KEY ("to_artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 승인 시각이 있는 버전의 본문은 상태와 관계없이 바꿀 수 없다(FR-020, research R9)
CREATE FUNCTION artifact_version_body_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.approved_at IS NOT NULL AND (
    NEW.approved_at IS NULL
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.summary IS DISTINCT FROM OLD.summary
    OR NEW.body IS DISTINCT FROM OLD.body
    OR NEW.body_schema IS DISTINCT FROM OLD.body_schema
  ) THEN
    RAISE EXCEPTION 'approved artifact_version % is immutable', OLD.id USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER artifact_version_body_immutable
  BEFORE UPDATE ON "artifact_version"
  FOR EACH ROW EXECUTE FUNCTION artifact_version_body_immutable();

-- 산출물은 물리 삭제하지 않는다(FR-024)
CREATE FUNCTION artifact_no_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% rows are never deleted', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER artifact_no_delete BEFORE DELETE ON "artifact"
  FOR EACH ROW EXECUTE FUNCTION artifact_no_delete();
CREATE TRIGGER artifact_version_no_delete BEFORE DELETE ON "artifact_version"
  FOR EACH ROW EXECUTE FUNCTION artifact_no_delete();
