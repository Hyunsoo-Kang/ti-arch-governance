-- 052 프로젝트 문서. 새 표만 만들므로 배포 전후 어느 쪽에 적용해도 된다

-- CreateEnum
CREATE TYPE "ProjectDocumentKind" AS ENUM ('rfp', 'proposal', 'contract', 'minutes', 'deliverable', 'other');

-- CreateEnum
CREATE TYPE "ProjectDocumentMediaType" AS ENUM ('pdf', 'docx', 'pptx', 'xlsx', 'hwp', 'hwpx');

-- CreateEnum
CREATE TYPE "ProjectDocumentStatus" AS ENUM ('uploaded', 'ready', 'rejected');

-- CreateTable
CREATE TABLE "project_document" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "series_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "kind" "ProjectDocumentKind" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "note" VARCHAR(500),
    "file_name" VARCHAR(200) NOT NULL,
    "media_type" "ProjectDocumentMediaType" NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" CHAR(64),
    "storage_key" TEXT NOT NULL,
    "status" "ProjectDocumentStatus" NOT NULL DEFAULT 'uploaded',
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMPTZ,
    "archived_at" TIMESTAMPTZ,
    "archived_by" UUID,

    CONSTRAINT "project_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_document_storage_key_key" ON "project_document"("storage_key");

-- CreateIndex
CREATE INDEX "project_document_project_idx" ON "project_document"("project_id", "status");

-- CreateIndex
CREATE INDEX "project_document_uploader_idx" ON "project_document"("uploaded_by", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "project_document_series_revision_key" ON "project_document"("series_id", "revision");

-- AddForeignKey
ALTER TABLE "project_document" ADD CONSTRAINT "project_document_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- 판은 1부터
ALTER TABLE "project_document" ADD CONSTRAINT "project_document_revision_check" CHECK ("revision" >= 1);
