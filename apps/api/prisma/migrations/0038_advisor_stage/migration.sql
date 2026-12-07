-- 047 AI 권고 단계(사전영업/RFP), 사전영업에서 이어간 요청, 요청의 현행 시스템. 추가만 하므로 배포 전후 어느 쪽에 적용해도 된다

-- CreateEnum
CREATE TYPE "AiAdviceStage" AS ENUM ('presales', 'rfp');

-- AlterTable
ALTER TABLE "ai_request" ADD COLUMN     "based_on_id" UUID,
ADD COLUMN     "stage" "AiAdviceStage" NOT NULL DEFAULT 'rfp';

-- CreateTable
CREATE TABLE "ai_request_system" (
    "request_id" UUID NOT NULL,
    "system_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "ai_request_system_pkey" PRIMARY KEY ("request_id","system_id")
);

-- CreateIndex
CREATE INDEX "ai_request_system_system_idx" ON "ai_request_system"("system_id");

-- AddForeignKey
ALTER TABLE "ai_request" ADD CONSTRAINT "ai_request_based_on_id_fkey" FOREIGN KEY ("based_on_id") REFERENCES "ai_request"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_request_system" ADD CONSTRAINT "ai_request_system_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_request_system" ADD CONSTRAINT "ai_request_system_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 현행 시스템은 5개까지
ALTER TABLE "ai_request_system" ADD CONSTRAINT "ai_request_system_position_check" CHECK ("position" BETWEEN 0 AND 4);
