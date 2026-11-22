-- 검토 워크플로를 원칙 전용에서 공통 모듈로 옮긴다(ADR-0020). 이름만 바꾸고 데이터는 그대로 둔다.

ALTER TYPE "PrincipleRequestKind" RENAME TO "ReviewRequestKind";
ALTER TYPE "PrincipleRequestStatus" RENAME TO "ReviewRequestStatus";
ALTER TYPE "PrincipleDecision" RENAME TO "ReviewerDecision";

ALTER TABLE "principle_version_editor" RENAME TO "artifact_version_editor";
ALTER TABLE "artifact_version_editor" RENAME CONSTRAINT "principle_version_editor_pkey" TO "artifact_version_editor_pkey";
ALTER TABLE "artifact_version_editor" RENAME CONSTRAINT "principle_version_editor_version_id_fkey" TO "artifact_version_editor_version_id_fkey";

ALTER TABLE "principle_review_request" RENAME TO "artifact_review_request";
ALTER TABLE "artifact_review_request" RENAME CONSTRAINT "principle_review_request_pkey" TO "artifact_review_request_pkey";
ALTER TABLE "artifact_review_request" RENAME CONSTRAINT "principle_review_request_version_id_fkey" TO "artifact_review_request_version_id_fkey";
ALTER INDEX "principle_review_request_version_idx" RENAME TO "artifact_review_request_version_idx";
ALTER INDEX "principle_review_request_open_key" RENAME TO "artifact_review_request_open_key";

ALTER TABLE "principle_reviewer" RENAME TO "artifact_reviewer";
ALTER TABLE "artifact_reviewer" RENAME CONSTRAINT "principle_reviewer_pkey" TO "artifact_reviewer_pkey";
ALTER TABLE "artifact_reviewer" RENAME CONSTRAINT "principle_reviewer_request_id_fkey" TO "artifact_reviewer_request_id_fkey";
ALTER INDEX "principle_reviewer_user_idx" RENAME TO "artifact_reviewer_user_idx";
