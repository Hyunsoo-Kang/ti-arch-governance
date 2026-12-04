-- 상태는 오해할 수 없게(헌장 설계 원칙 4): 함께 채워져야 하는 열과 상태-시각 짝을 DB가 강제한다.
-- 승인 버전의 상태(status)와 승인 시각은 짝이 아니다 — 승인본에 폐기를 요청하면 in_review이면서 승인 시각을 가진다.

-- 승인 시각과 승인자는 함께 있거나 함께 없다
ALTER TABLE "artifact_version"
  ADD CONSTRAINT "artifact_version_approval_pair" CHECK (num_nonnulls("approved_at", "approved_by") IN (0, 2));

-- 자가 점검 제출 시각과 제출자는 함께 있거나 함께 없다
ALTER TABLE "compliance_version"
  ADD CONSTRAINT "compliance_version_self_submit_pair" CHECK (num_nonnulls("self_submitted_at", "self_submitted_by") IN (0, 2));

-- 게이트 리뷰 결과와 결과 시각은 함께 있거나 함께 없다
ALTER TABLE "review"
  ADD CONSTRAINT "review_result_pair" CHECK (num_nonnulls("result", "result_at") IN (0, 2));

-- 검토 요청: 열림 ⇔ 닫힌 시각 없음
ALTER TABLE "artifact_review_request"
  ADD CONSTRAINT "artifact_review_request_closed_pair" CHECK (("status" = 'open') = ("closed_at" IS NULL));

-- AI 요청: 종료 상태 ⇔ 종료 시각 있음(미종료 부분 인덱스가 이 불변식을 전제로 한다), 실패 ⇔ 실패 사유 있음
ALTER TABLE "ai_request"
  ADD CONSTRAINT "ai_request_finished_pair" CHECK (("status" IN ('completed', 'failed', 'canceled')) = ("finished_at" IS NOT NULL)),
  ADD CONSTRAINT "ai_request_failure_pair" CHECK (("status" = 'failed') = ("failure" IS NOT NULL));
