-- 단계(순차) 결재(ADR-0022, 005 data-model ArtifactReviewer.stage). NULL = 기존 전원 승인 방식
ALTER TABLE "artifact_reviewer" ADD COLUMN "stage" INTEGER;
ALTER TABLE "artifact_reviewer" ADD CONSTRAINT "artifact_reviewer_stage_check" CHECK ("stage" IS NULL OR "stage" >= 1);
