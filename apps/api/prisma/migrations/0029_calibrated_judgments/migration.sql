-- 011 보정 판정: AI 설정에 기능별 켬/끔
ALTER TABLE "ai_settings"
  ADD COLUMN "judge_claims" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "judge_scope" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "judge_adr_check" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "judge_compliance" BOOLEAN NOT NULL DEFAULT true;
