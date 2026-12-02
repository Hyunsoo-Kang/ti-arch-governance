-- 012: 프로젝트 허브(spec FR-001). 단계·리드 아키텍트·PM, 게이트별 계획 기한.
-- CreateEnum
CREATE TYPE "ProjectPhase" AS ENUM ('planning', 'analysis', 'design', 'build', 'test', 'transition', 'operation');

-- AlterTable
ALTER TABLE "project" ADD COLUMN     "phase" "ProjectPhase" NOT NULL DEFAULT 'planning',
ADD COLUMN     "lead_architect_id" UUID,
ADD COLUMN     "pm_id" UUID;

-- CreateTable
CREATE TABLE "project_gate_plan" (
    "project_id" UUID NOT NULL,
    "gate_id" UUID NOT NULL,
    "due_on" DATE NOT NULL,

CONSTRAINT "project_gate_plan_pkey" PRIMARY KEY ("project_id","gate_id")
);

-- CreateIndex
CREATE INDEX "project_gate_plan_gate_idx" ON "project_gate_plan"("gate_id");

-- AddForeignKey
ALTER TABLE "project" ADD CONSTRAINT "project_lead_architect_id_fkey" FOREIGN KEY ("lead_architect_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project" ADD CONSTRAINT "project_pm_id_fkey" FOREIGN KEY ("pm_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_gate_plan" ADD CONSTRAINT "project_gate_plan_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_gate_plan" ADD CONSTRAINT "project_gate_plan_gate_id_fkey" FOREIGN KEY ("gate_id") REFERENCES "review_gate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
