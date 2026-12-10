-- 064 고객사 솔루션 전환 제약(추가만)
-- CreateEnum
CREATE TYPE "answer_state" AS ENUM ('yes', 'no', 'checking');

-- CreateEnum
CREATE TYPE "solution_priority" AS ENUM ('high', 'medium', 'low');

-- CreateTable
CREATE TABLE "client_solution" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "technology_id" UUID NOT NULL,
    "product_version" VARCHAR(60),
    "vendor" VARCHAR(80),
    "priority" "solution_priority",
    "activex" BOOLEAN NOT NULL DEFAULT false,
    "jdk_8" "answer_state" NOT NULL DEFAULT 'checking',
    "jdk_11" "answer_state" NOT NULL DEFAULT 'checking',
    "jdk_17" "answer_state" NOT NULL DEFAULT 'checking',
    "jdk_21" "answer_state" NOT NULL DEFAULT 'checking',
    "jdk_25" "answer_state" NOT NULL DEFAULT 'checking',
    "javax" "answer_state" NOT NULL DEFAULT 'checking',
    "jakarta" "answer_state" NOT NULL DEFAULT 'checking',
    "recommended_version" VARCHAR(100),
    "integration_change" "answer_state" NOT NULL DEFAULT 'checking',
    "integration_note" VARCHAR(300),
    "license_basis" VARCHAR(200),
    "ip_bound" "answer_state" NOT NULL DEFAULT 'checking',
    "mac_bound" "answer_state" NOT NULL DEFAULT 'checking',
    "host_bound" "answer_state" NOT NULL DEFAULT 'checking',
    "reissue_on_server_change" "answer_state" NOT NULL DEFAULT 'checking',
    "container_support" "answer_state" NOT NULL DEFAULT 'checking',
    "scale_out_basis" VARCHAR(200),
    "note" VARCHAR(500),
    "source" VARCHAR(200),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "client_solution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_solution_system" (
    "solution_id" UUID NOT NULL,
    "system_id" UUID NOT NULL,

    CONSTRAINT "client_solution_system_pkey" PRIMARY KEY ("solution_id","system_id")
);

-- CreateIndex
CREATE INDEX "client_solution_client_idx" ON "client_solution"("client_id");

-- CreateIndex
CREATE INDEX "client_solution_system_system_idx" ON "client_solution_system"("system_id");

-- AddForeignKey
ALTER TABLE "client_solution" ADD CONSTRAINT "client_solution_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_solution" ADD CONSTRAINT "client_solution_technology_id_fkey" FOREIGN KEY ("technology_id") REFERENCES "technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_solution_system" ADD CONSTRAINT "client_solution_system_solution_id_fkey" FOREIGN KEY ("solution_id") REFERENCES "client_solution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_solution_system" ADD CONSTRAINT "client_solution_system_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
