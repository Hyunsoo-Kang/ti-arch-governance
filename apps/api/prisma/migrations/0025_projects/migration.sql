-- 007: 프로젝트(data-model Project, ProjectSystem)와 산출물의 프로젝트(artifact.project_id, research R9).
-- 프로젝트는 지우지 않고 종료만 한다. ADR·REV만 프로젝트를 가질 수 있다(도메인 규칙).
-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('active', 'closed');

-- AlterTable
ALTER TABLE "artifact" ADD COLUMN     "project_id" UUID;

-- CreateTable
CREATE TABLE "project" (
    "id" UUID NOT NULL,
    "division_id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(500),
    "starts_on" DATE,
    "ends_on" DATE,
    "status" "ProjectStatus" NOT NULL DEFAULT 'active',
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

CONSTRAINT "project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_system" (
    "project_id" UUID NOT NULL,
    "system_id" UUID NOT NULL,

CONSTRAINT "project_system_pkey" PRIMARY KEY ("project_id","system_id")
);

-- CreateIndex
CREATE INDEX "project_name_trgm" ON "project" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "project_division_code_key" ON "project"("division_id", "code");

-- CreateIndex
CREATE INDEX "project_system_system_idx" ON "project_system"("system_id");

-- CreateIndex
CREATE INDEX "artifact_project_idx" ON "artifact"("project_id");

-- AddForeignKey
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project" ADD CONSTRAINT "project_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_system" ADD CONSTRAINT "project_system_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_system" ADD CONSTRAINT "project_system_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- data-model Project.code 형식, Project.ends_on >= starts_on
ALTER TABLE "project" ADD CONSTRAINT "project_code_format" CHECK ("code" ~ '^[A-Z0-9][A-Z0-9-]{1,19}$');
ALTER TABLE "project" ADD CONSTRAINT "project_period" CHECK ("ends_on" IS NULL OR "starts_on" IS NULL OR "ends_on" >= "starts_on");
