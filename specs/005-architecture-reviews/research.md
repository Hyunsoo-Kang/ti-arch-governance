# Research: 아키텍처 리뷰 관리

모든 결정은 001~004의 구조(Modular Monolith, 커널 공개 API, 검토 공통 모듈 ADR-0020·0021, 공유 기술·시스템 목록,
`BaselineConformance`)를 전제로 한다. spec 미결 항목은 없다(명확화 4건 반영). 아래는 계획 단계에서 정한 설계 결정이다.

## R1. 모듈 경계와 이름

- **Decision**: 새 Bounded Context `gate-reviews` 모듈(`apps/api/src/modules/gate-reviews`)을 둔다. API 경로는 `/reviews`,
  `/review-gates`, `/systems/{id}/review-cycles`, 화면 경로는 `/reviews`. 게이트·체크리스트 템플릿·결재선 틀·리뷰 회차는
  리뷰만 쓰는 기준 데이터이므로 분류(`taxonomy`)가 아니라 이 모듈이 소유한다. 시스템은 004의 공유 목록(taxonomy)을 쓴다.
- **Rationale**: 영역 1개 = 모듈 1개(헌장). 이미 검토 공통 모듈 이름이 `reviews`라서 같은 이름을 쓰면 혼동된다. 게이트·템플릿을
  분류에 두면 분류 모듈이 리뷰 규칙(템플릿 버전 고정)을 알아야 한다.
- **Alternatives**: 공통 `reviews` 모듈을 `review-workflow`로 이름 바꾸기(002~004 파일·import 대량 변경) — 기각.

## R2. 리뷰 본문 `rev@1`

- **Decision**: 커널 `ArtifactVersion.body`에 zod로 검증하는 `rev@1`을 둔다.
  `{ summary, technologyIds[], links[{ name, url }], templates{ checklistVersionId, approvalLineVersionId },
  answers[{ itemNo, answer: met|unmet|na, note, evidence[{ name, url }] }] }`. 제목은 커널 `title`, 범위는 커널 부문(=시스템
  소속 부문 1개), 시스템·회차·게이트는 `review` 행(R3).
- **Rationale**: 체크리스트 응답을 본문에 두면 결재 중 잠금·승인본 불변·버전 비교가 커널 규칙으로 저절로 된다(FR-013).
  템플릿 버전은 본문에 고정해 재리뷰에서만 바꾼다(FR-004·FR-028).
- **Alternatives**: 응답을 별도 테이블(잠금·버전 복사를 다시 구현) — 기각. 응답 조회(컴플라이언스·필터)용 행은 필요해지면
  ADR 조회용 행처럼 더한다.

## R3. 리뷰 행과 고유성

- **Decision**: `review(artifact_id PK, system_id, cycle_id, gate_id, result, result_at, next_finding_no, discarded_at)`.
  (cycle_id, gate_id)에 `discarded_at IS NULL` 부분 고유 인덱스(FR-007·FR-029). 시스템은 생성 시점 ID를 두고 조회 때
  `resolve(mergedIntoId)`로 남는 시스템에 묶는다(004 D10).
- **Rationale**: 결과(통과·조건부 통과)는 승인 이후 지적사항 종결로 바뀌므로(FR-025) 불변 버전이 아니라 리뷰 행이 가진다.
- **Alternatives**: 결과를 버전 본문에(조건부 → 통과 자동 전환이 승인본을 고치게 됨) — 기각.

## R4. 게이트·템플릿·결재선 틀·회차

- **Decision**:
  - `review_gate(id, name, description, sort_order, skippable, active)` — 버전 없음, 감사.
  - `review_checklist_version(id, gate_id, version_no, items jsonb, created_by, created_at)` — 항목 `{ no, question, guide,
    required, evidenceRequired, grounds[{ code, versionNo, itemNo? }] }`, 항목 번호는 `review_gate.next_item_no`로 매김(지운 번호
    재사용 안 함).
  - `review_approval_line_version(id, gate_id, version_no, stages jsonb, …)` — 단계 `{ order, name, area: AA|TA|DA|null }`, 1~5개.
  - `review_cycle(id, system_id, name, starts_on, ends_on, status open|closed, created_by)` — (system_id, lower(name)) 고유.
  - 템플릿·결재선 저장은 승인 없이 새 버전을 만든다(clarify Q4). 게이트의 "현재" 버전은 최대 version_no.
- **Rationale**: 템플릿은 산출물이 아니므로 커널 참조를 쓰지 않고 인용을 jsonb로 둔다. 근거 변경 감지는 R10의 이벤트 구독으로 한다.
- **Alternatives**: 템플릿을 산출물 유형으로(검토·승인 흐름이 생김, clarify Q4와 어긋남) — 기각.

## R5. 순차 결재 — 검토 공통 모듈 확장 (ADR-0022)

- **Decision**: 검토 공통 모듈에 "단계" 방식을 더한다.
  - `artifact_reviewer.stage int NULL`(NULL = 기존 전원 승인 방식). 같은 요청에서 stage는 1..n 연속, 단계마다 1명.
  - `ReviewProfile.approvalStages?(version) → Stage[]`(`{ order, name, satisfiedBy(subject) }`)가 있으면 요청은 `stages[{ order,
    userId }]`를 받고, 후보·요건 검사를 단계별로 한다(요청자·편집자 제외, 한 사람 한 단계).
  - 현재 단계 = 결정이 pending인 가장 작은 stage. `decide`는 현재 단계 결재자만 할 수 있다(아니면 409 `not-your-turn`).
    승인하면 다음 단계 결재자에게 할 일·알림을 만든다. 처음 요청 시에는 1단계에만 할 일을 만든다.
  - 반려는 기존 규칙대로 요청을 닫는다(어느 단계든). 재요청은 새 요청이므로 모든 단계 승인이 초기화된다(FR-019).
  - 마지막 단계 승인에 영역 입력(결과)이 필요하므로 `decide` 입력에 `extra?: unknown`을 더하고
    `ReviewProfile.checkFinal?(version, code, extra)`가 검증(열린 지적사항은 프로필이 조회), `afterApproved`에 `extra`를 넘긴다.
  - 결재자 재지정: 아직 차례가 오지 않은 단계 또는 자격을 잃은 결재자만(`replaceStageReviewer`).
- **Rationale**: 댓글 확인·자기 승인 금지·철회·자격 상실·할 일·감사를 다시 구현하지 않는다. 원칙·기준선·ADR은 `approvalStages`가
  없어 동작이 그대로다(회귀로 확인).
- **Alternatives**: 리뷰 모듈이 결재를 따로 구현(공통 규칙 중복, ADR-0020 취지와 어긋남) — 기각. 단계별 다수 결재자(spec 가정:
  단계당 1명, 필요하면 단계를 나눔) — 보류.

## R6. 결과와 자동 통과

- **Decision**: `checkFinal`에서 결과 `pass | conditional`을 받는다. conditional은 열린 지적사항 ≥ 1, 열린 high가 있으면 pass 불가.
  `afterApproved`에서 `review.result`를 기록한다. 지적사항 상태 변경 서비스는 같은 트랜잭션에서 "conditional 이고 열린(열림·조치함)
  지적사항 0"이면 `result = pass`로 바꾸고 감사 `review.result_auto_passed`·알림을 남긴다(SC-006).
- **Rationale**: 결과 전환이 지적사항 변경과 한 트랜잭션이면 부분 실패가 없다.

## R7. 지적사항

- **Decision**: `review_finding(id, review_id, no, title, body, severity, grounds jsonb, checklist_item_nos int[], assignee_id,
  due_on date, status open|resolved|closed|accepted, created_by, …)` + `review_finding_event(finding_id, kind, actor_id, note,
  evidence jsonb, at)`. 버전에 묶지 않는다(FR-026). 인용은 `{code, versionNo, itemNo?}` jsonb(만들 때 승인 버전으로 고정).
  번호는 `review.next_finding_no`. 리뷰를 볼 수 없는 사람에게는 배정할 수 없다.
- **Rationale**: 지적사항은 승인 뒤에도 바뀌는 업무 기록이라 불변 버전 모델과 맞지 않는다. 이력 테이블로 감사·화면 이력을 함께 낸다.

## R8. 영업 노출 (FR-031, SC-007)

- **Decision**: 정책 `canRead`에서 `type = REV`이고 그 부문에서 영업 역할만 가진 사용자는 거부한다(일반 산출물·댓글·버전·반출
  API 모두 막힘). 대신 리뷰 모듈의 목록·상세·게이트 현황은 영업에게 `ReviewProgress`(ID·제목·시스템·회차·게이트·상태·결재
  진행·결과·심각도별 지적사항 수)만 서버에서 만들어 준다. 결재 요청 전(작성 중) 리뷰는 영업에게 나오지 않는다. ⌘K는 영업에게
  REV를 ID·제목으로만 보인다.
- **Rationale**: 가림을 화면이 아니라 서버 응답 모양으로 강제한다. 정책 표를 넓히지 않고 좁힌다(001 FR-014 허용).
- **Alternatives**: 같은 DTO에서 필드만 null(실수로 새 필드가 새는 위험) — 기각.

## R9. 기준선 대비 (FR-015·FR-024)

- **Decision**: `BaselineConformance.check({ technologyIds, divisions: [시스템 부문] })`를 그대로 쓴다. 결과는 요청자에게 경고,
  결재자에게 지적사항 후보로 보이며, 막지 않는다. 후보에서 만든 지적사항은 근거 기준선 항목이 인용되고 심각도 high로 채워진다.

## R10. 재검토 필요와 템플릿 근거 변경

- **Decision**: 리뷰 근거(원칙·기준선 항목·ADR)는 커널 `grounds` 참조(+ 기준선 항목 번호 `review_ground_item`)로 저장해 커널의
  기존 재검토 전파(`artifact.version_approved`·`artifact.deprecated`)를 그대로 쓴다. 템플릿 항목 근거는 커널 참조가 아니므로
  리뷰 모듈이 같은 이벤트를 구독해 현재 템플릿 버전에 그 산출물 인용이 있으면 플랫폼 관리자 할 일 `review.template_ground_changed`
  를 만든다.

## R11. 지적사항 기한 알림

- **Decision**: Vercel Cron 하나를 더한다: `/api/v1/internal/cron/finding-deadlines`, 매일 08:00 KST(`0 23 * * *`). 기한 3일 전
  열린 지적사항에 알림 1회(`review_finding.reminded_at`으로 중복 방지), 기한 지난 지적사항은 할 일 `dueAt`을 기한으로 두어 내
  할 일 정렬 맨 위(기존 `work_item.due_at` 사용). 기존 cron과 같은 보호(CRON_SECRET).
- **Rationale**: 기한 판정은 요청 시점 계산으로 화면에 보일 수 있지만 "임박 알림 1회"는 예약 실행이 필요하다.

## R12. 재리뷰와 폐기

- **Decision**: 재리뷰 = 커널 `revise`(새 버전 초안) 후 리뷰 모듈이 본문을 최신 템플릿으로 다시 맞춘다(새 항목 미응답, 사라진 항목
  버림). 승인 시 커널이 직전 승인본을 superseded로 바꾼다. 미승인 리뷰 폐기는 커널 `deprecate`(초안 즉시 폐기 경로) + `review.
  discarded_at` 기록으로 부분 고유 인덱스에서 빠진다.

## R13. 게이트 현황과 목록

- **Decision**: 게이트 현황은 (resolve된 시스템, 회차)에 대해 사용 중 게이트 × 리뷰 행 + 커널 최신 버전 상태 + 열린 요청의 현재
  단계 + 열린 지적사항 수를 한 번의 조회로 만든다. 목록은 커널 산출물 + review 행 조인, 결재 진행은 열린 요청의 reviewer stage로
  계산한다. 인덱스: review(system_id, cycle_id), review(gate_id), review_finding(review_id, status), review_finding(assignee_id, status).
- **Rationale**: 리뷰 1,000·지적사항 5,000 규모(SC-003)는 집계 테이블 없이 충분하다.

## R14. 할 일·알림 종류

- **Decision**: 검토 공통 종류(`review.review`, `review.rejected`, `review.reviewer_needed`, `review.approved`)에
  `review.stage_turn`(결재 차례), `review.finding_assigned`, `review.finding_due`, `review.finding_resolved`(확인 요청),
  `review.finding_reopened`, `review.auto_passed`, `review.template_ground_changed`를 더한다. 재검토 필요는 커널 공통 종류를 쓴다.

## R15. 시드

- **Decision**: 마이그레이션이 아니라 시드 스크립트(`seed:reviews`)로 기본 게이트 3개(착수·설계·오픈 전), 예시 체크리스트(게이트마다
  4~6항목, 근거는 운영에 있는 승인 기준선이 있으면 인용, 없으면 비움)와 결재선 틀(1단계 TA, 2단계 영역 무관)을 넣는다. 운영에는
  사용자가 직접 실행한다. 시연용 `seed:reviews demo`는 회차·리뷰·지적사항을 만든다.
