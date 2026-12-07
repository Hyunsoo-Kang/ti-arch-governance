-- 045 시스템 서버 구성: 서버 묶음(역할·환경·대수·CPU·메모리)과 그 위 구성 요소(기술·정확한 버전). 기술 동향 배치가 이 버전들도 점검한다

-- CreateEnum
CREATE TYPE "ServerRole" AS ENUM ('web', 'was', 'app', 'db', 'batch', 'other');

-- CreateEnum
CREATE TYPE "ServerEnvironment" AS ENUM ('prod', 'stage', 'dev');

-- AlterTable
ALTER TABLE "system" ADD COLUMN     "stack_updated_at" TIMESTAMPTZ,
ADD COLUMN     "stack_updated_by" UUID,
ADD COLUMN     "stack_version" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "system_server" (
    "id" UUID NOT NULL,
    "system_id" UUID NOT NULL,
    "role" "ServerRole" NOT NULL,
    "environment" "ServerEnvironment" NOT NULL DEFAULT 'prod',
    "name" VARCHAR(60) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "cpu_cores" INTEGER,
    "memory_gb" INTEGER,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "system_server_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_component" (
    "id" UUID NOT NULL,
    "server_id" UUID NOT NULL,
    "technology_id" UUID NOT NULL,
    "version" VARCHAR(40) NOT NULL,
    "note" VARCHAR(100),
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "system_component_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "system_server_system_idx" ON "system_server"("system_id");

-- CreateIndex
CREATE INDEX "system_component_server_idx" ON "system_component"("server_id");

-- CreateIndex
CREATE INDEX "system_component_technology_version_idx" ON "system_component"("technology_id", "version");

-- AddForeignKey
ALTER TABLE "system_server" ADD CONSTRAINT "system_server_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_component" ADD CONSTRAINT "system_component_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "system_server"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_component" ADD CONSTRAINT "system_component_technology_id_fkey" FOREIGN KEY ("technology_id") REFERENCES "technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- 값 범위
ALTER TABLE "system_server" ADD CONSTRAINT "system_server_count_check" CHECK ("count" BETWEEN 1 AND 999),
ADD CONSTRAINT "system_server_cpu_check" CHECK ("cpu_cores" IS NULL OR "cpu_cores" BETWEEN 1 AND 1024),
ADD CONSTRAINT "system_server_memory_check" CHECK ("memory_gb" IS NULL OR "memory_gb" BETWEEN 1 AND 65536);
