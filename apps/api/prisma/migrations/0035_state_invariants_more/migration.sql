-- 상태는 오해할 수 없게(헌장 설계 원칙 4) 두 번째: 지금 쓰는 쪽이 이미 지키는 짝을 DB도 강제한다.

-- 검토자: 대기 ⇔ 결정 시각 없음
ALTER TABLE "artifact_reviewer"
  ADD CONSTRAINT "artifact_reviewer_decided_pair" CHECK (("decision" = 'pending') = ("decided_at" IS NULL));

-- 단계 결재: 한 요청의 한 단계엔 빠지지 않은 결재자가 한 명
CREATE UNIQUE INDEX "artifact_reviewer_one_per_stage" ON "artifact_reviewer"("request_id", "stage")
  WHERE "removed_at" IS NULL AND "stage" IS NOT NULL;

-- 폐기 요청은 사유가 있고, 대체 산출물은 폐기 요청에만
ALTER TABLE "artifact_review_request"
  ADD CONSTRAINT "artifact_review_request_deprecate_reason" CHECK ("kind" <> 'deprecate' OR "reason" IS NOT NULL),
  ADD CONSTRAINT "artifact_review_request_replacement_kind" CHECK ("replacement_artifact_id" IS NULL OR "kind" = 'deprecate');

-- 댓글 해결: 해결자와 해결 시각은 함께
ALTER TABLE "artifact_comment"
  ADD CONSTRAINT "artifact_comment_resolved_pair" CHECK (num_nonnulls("resolved_by", "resolved_at") IN (0, 2));

-- 참조 재검토 표시: 표시 ⇔ 표시 시각
ALTER TABLE "artifact_reference"
  ADD CONSTRAINT "artifact_reference_flag_pair" CHECK ("needs_review" = ("flagged_at" IS NOT NULL));

-- 역할 회수: 회수자와 회수 시각은 함께
ALTER TABLE "role_assignment"
  ADD CONSTRAINT "role_assignment_revoked_pair" CHECK (num_nonnulls("revoked_by", "revoked_at") IN (0, 2));

-- 인증 코드는 소진 또는 무효 중 한 번만 끝난다
ALTER TABLE "verification_code"
  ADD CONSTRAINT "verification_code_ended_once" CHECK (num_nonnulls("consumed_at", "invalidated_at") <= 1);

-- 병합된 기술·시스템은 비활성
ALTER TABLE "technology"
  ADD CONSTRAINT "technology_merged_inactive" CHECK ("merged_into_id" IS NULL OR NOT "active");
ALTER TABLE "system"
  ADD CONSTRAINT "system_merged_inactive" CHECK ("merged_into_id" IS NULL OR NOT "active");

-- 점검 캠페인: 초안 ⇔ 시작 전, 종료 ⇔ 종료 시각
ALTER TABLE "compliance_campaign"
  ADD CONSTRAINT "compliance_campaign_status_pair"
  CHECK ((("status" = 'draft') = ("started_at" IS NULL)) AND (("status" = 'closed') = ("closed_at" IS NOT NULL)));

-- 점검 예외: ADR 예외는 ADR을, 자체 예외는 사유와 만료일을 가진다(섞이지 않게)
ALTER TABLE "compliance_exception"
  ADD CONSTRAINT "compliance_exception_kind_shape" CHECK (
    ("kind" = 'adr' AND "adr_artifact_id" IS NOT NULL AND "adr_version_no" IS NOT NULL AND "reason" IS NULL AND "expires_on" IS NULL)
    OR ("kind" = 'own' AND "adr_artifact_id" IS NULL AND "adr_version_no" IS NULL AND "reason" IS NOT NULL AND "expires_on" IS NOT NULL)
  );

-- 점검 결과(준수율·등급·집계·승인 시각)는 함께 기록된다
ALTER TABLE "compliance_version"
  ADD CONSTRAINT "compliance_version_result_all" CHECK (num_nonnulls("rate", "grade", "counts", "approved_at") IN (0, 4));

-- AI 대화 답변: 생성 중 ⇔ 종료 시각 없음, 실패 ⇔ 실패 사유
ALTER TABLE "ai_chat_turn"
  ADD CONSTRAINT "ai_chat_turn_finished_pair" CHECK (("status" = 'streaming') = ("finished_at" IS NULL)),
  ADD CONSTRAINT "ai_chat_turn_failure_pair" CHECK (("status" = 'failed') = ("failure" IS NOT NULL));

-- AI 첨부: 거절 ⇔ 거절 사유
ALTER TABLE "ai_attachment"
  ADD CONSTRAINT "ai_attachment_reject_pair" CHECK (("status" = 'rejected') = ("reject_reason" IS NOT NULL));

-- AI 초안 점검 지적: 해결자·해결 시각은 함께, 열림 ⇔ 미해결
ALTER TABLE "ai_draft_finding"
  ADD CONSTRAINT "ai_draft_finding_resolution_pair"
  CHECK (num_nonnulls("resolved_by", "resolved_at") IN (0, 2) AND (("resolution" = 'open') = ("resolved_at" IS NULL)));

-- AI 설정: 대체 공급자와 모델은 함께
ALTER TABLE "ai_settings"
  ADD CONSTRAINT "ai_settings_fallback_pair" CHECK (num_nonnulls("fallback_provider", "fallback_model") IN (0, 2));
