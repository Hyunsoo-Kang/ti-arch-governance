-- 실패 동작도 설계 대상(헌장 설계 원칙 5): 같은 사람의 같은 입력이 진행 중이면 두 번째 요청은 만들지 않는다(두 번 누름·재시도).
-- 다시 만들기(regenerate_of)는 의도한 중복이라 뺀다.
CREATE UNIQUE INDEX "ai_request_running_input_key" ON "ai_request"("requester_id", "input_hash")
  WHERE finished_at IS NULL AND regenerate_of IS NULL;
