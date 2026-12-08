-- 053 고객사: 부문 아래 고객사, 프로젝트·시스템의 고객사, 고객사 범위 산출물(artifact_client), 복사본 출처(derived_from)
-- 새 표·null 허용 열만 더한다. 기존 데이터는 바뀌지 않는다


-- AlterTable
ALTER TABLE "artifact" ADD COLUMN     "derived_from_acked_no" INTEGER,
ADD COLUMN     "derived_from_id" UUID,
ADD COLUMN     "derived_from_version_no" INTEGER;

-- AlterTable
ALTER TABLE "project" ADD COLUMN     "client_id" UUID;

-- AlterTable
ALTER TABLE "system" ADD COLUMN     "client_id" UUID;

-- CreateTable
CREATE TABLE "artifact_client" (
    "artifact_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    CONSTRAINT "artifact_client_pkey" PRIMARY KEY ("artifact_id","client_id")
);

-- CreateTable
CREATE TABLE "client" (
    "id" UUID NOT NULL,
    "division_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "client_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "artifact_client_client_idx" ON "artifact_client"("client_id", "artifact_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_division_name_key" ON "client"("division_id", "name");

-- CreateIndex
CREATE INDEX "artifact_derived_from_idx" ON "artifact"("derived_from_id");

-- CreateIndex
CREATE INDEX "project_client_idx" ON "project"("client_id");

-- CreateIndex
CREATE INDEX "system_client_idx" ON "system"("client_id");

-- AddForeignKey
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_derived_from_id_fkey" FOREIGN KEY ("derived_from_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_client" ADD CONSTRAINT "artifact_client_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artifact_client" ADD CONSTRAINT "artifact_client_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system" ADD CONSTRAINT "system_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project" ADD CONSTRAINT "project_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client" ADD CONSTRAINT "client_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 복사본 출처 판은 1 이상
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_derived_from_version_check" CHECK ("derived_from_version_no" IS NULL OR "derived_from_version_no" >= 1);
