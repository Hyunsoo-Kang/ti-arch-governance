# Data Model: 아키텍처 리뷰 관리

001 커널(산출물·버전·참조·댓글·감사), 003·004의 분류(기술·시스템), 검토 공통 모듈, 할 일·알림을 그대로 쓰고 아래만 더한다.

## 커널·정책 변경 (artifacts, shared/authz)

- 정책 `canRead`: `type = REV`이면, 그 부문에서 영업 역할만 가진 사용자는 거부(R8). 영업의 리뷰 조회는 리뷰 모듈의 진행 응답으로만.
- 정책 표 `writable`: 이미 `architect`·`delivery`에 `REV`가 있다(변경 없음).
- 일반 산출물 API에서 `type = REV` 생성 차단(BSL·ADR과 같음).

## 검토 공통 모듈 (reviews, R5 — ADR-0022)

### ArtifactReviewer 변경

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| stage | int, null | NULL = 전원 승인 방식. 값이 있으면 같은 요청 안에서 1..n 연속, 단계마다 1명 |

### ReviewProfile 확장

- `approvalStages?(version, code) → Promise<Stage[]>`, `Stage = { order, name, label, satisfiedBy(subject) → boolean }`
- `checkFinal?(version, code, extra) → Promise<void>`: 마지막 단계 승인 직전 영역 입력 검증(결과 등)
- `afterApproved(actor, code, artifactId, area, extra?)`: `extra` 전달
- 도메인 함수: `currentStage(reviewers)`, `outcomeOf`(단계 방식: 모든 단계 승인 → approved, 하나라도 반려 → rejected)
- 문제 유형: 409 `not-your-turn`, 422 `stage-unfilled`(`data.stages`), 422 `stage-reviewer-invalid`

## 리뷰 모듈 (gate-reviews)

### ReviewGate (R4)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| name | varchar(40) | 고유(대소문자 무시) |
| description | varchar(500), null | |
| sortOrder | int | 표시·앞 게이트 판정 순서 |
| skippable | boolean | 앞 게이트 판정에서 제외 |
| active | boolean | 사용 중지 시 새 리뷰 불가 |
| nextItemNo | int | 체크리스트 항목 번호, 1부터, 줄지 않음 |

감사: `review_gate.created|updated|reordered|deactivated`. 삭제하지 않는다(사용 중지만, 헌장 물리 삭제 금지).

### ReviewChecklistVersion

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| gateId | uuid | FK ReviewGate |
| versionNo | int | (gateId, versionNo) 고유 |
| items | jsonb | `[{ no, question(≤500), guide?(≤1000), required, evidenceRequired, grounds[{ code, versionNo, itemNo? }] }]`, 1~50개 |
| createdBy, createdAt | | 감사 `review_checklist.published` |

### ReviewApprovalLineVersion

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| gateId | uuid | FK |
| versionNo | int | (gateId, versionNo) 고유 |
| stages | jsonb | `[{ order, name(≤40), area: AA·TA·DA·null }]`, 1~5개, order 1..n |

### ReviewCycle

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| systemId | uuid | FK System(생성 시점 ID, 조회 시 resolve) |
| name | varchar(60) | (systemId, lower(name)) 고유 |
| startsOn, endsOn | date(월 1일), null | endsOn ≥ startsOn |
| status | enum open·closed | closed면 새 리뷰 불가 |
| createdBy, createdAt, updatedAt | | 감사 `review_cycle.created|updated|closed` |

### Review (커널 Artifact type = REV의 영역 행, R3)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| artifactId | uuid | PK, FK Artifact |
| systemId | uuid | FK System |
| cycleId | uuid | FK ReviewCycle(같은 시스템) |
| gateId | uuid | FK ReviewGate |
| result | enum pass·conditional, null | 마지막 단계 승인 시 기록, 자동 통과로 conditional → pass |
| resultAt | timestamptz, null | |
| nextFindingNo | int | 1부터 |
| discardedAt | timestamptz, null | 미승인 폐기 |

고유: (cycleId, gateId) WHERE discardedAt IS NULL. 인덱스: (systemId, cycleId), (gateId).
커널 부문 = 시스템 소속 부문 1개. 커널 영역 없음(검토 자격은 단계 요건).

### 리뷰 버전 본문 `rev@1` (커널 `ArtifactVersion.body`, R2)

```text
{
  schema: 'rev@1',
  summary: RichText(≤20,000),
  technologyIds: uuid[](≤30),
  links: [{ name(≤80), url(http/https, ≤500) }](≤20),
  templates: { checklistVersionId, approvalLineVersionId },
  answers: [{ itemNo, answer: 'met'|'unmet'|'na'|null, note(≤2,000), evidence: [{ name, url }](≤5) }]
}
```

- `answers`의 itemNo 집합 = 고정된 체크리스트 버전의 항목 번호 집합(만들 때·재리뷰 시 맞춤).
- 근거는 본문이 아니라 커널 참조(`grounds`, 원칙·기준선·ADR 버전) + `ReviewGroundItem(versionId, referenceId, itemNo)`(기준선 항목).
- 제목은 커널 `title`(≤120, 기본 "시스템 · 게이트").

### ReviewFinding (R7)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| reviewId | uuid | FK Review |
| no | int | (reviewId, no) 고유, `F-{no}` |
| title | varchar(120) | |
| body | text | 서식 있는 텍스트 ≤5,000 |
| severity | enum high·medium·low | |
| grounds | jsonb | `[{ code, versionNo, itemNo? }]` 만들 때 승인(대체·폐기 아님) 버전만, 버전 고정 |
| checklistItemNos | int[] | 리뷰 현재 버전 항목 번호 |
| assigneeId | uuid | 리뷰를 볼 수 있는 수행팀·아키텍트 |
| dueOn | date, null | KST 날짜 |
| status | enum open·resolved·closed·accepted | |
| remindedAt | timestamptz, null | 임박 알림 1회 |
| createdBy, createdAt, updatedAt | | |

인덱스: (reviewId, status), (assigneeId, status), (status, dueOn).

### ReviewFindingEvent

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| findingId | uuid | FK |
| kind | enum created·updated·resolved·closed·reopened·accepted·reassigned | |
| actorId | uuid | |
| note | varchar(2000), null | resolved(≥10자)·reopened·accepted(사유 필수) |
| evidence | jsonb | 조치 증빙 링크 ≤5 |
| at | timestamptz | |

## 상태 전이

### 리뷰 버전 (커널 상태 + 검토 공통)

```text
draft ──결재 요청(사전 검사·앞 게이트 통과·단계 결재자)──▶ in_review
in_review ──현재 단계 승인(마지막 아님)──▶ in_review (다음 단계)
in_review ──마지막 단계 승인 + 결과──▶ approved  (review.result = pass|conditional)
in_review ──어느 단계 반려──▶ rejected ──보완·재요청──▶ in_review(1단계부터)
in_review ──철회──▶ draft
approved ──재리뷰(revise)──▶ 새 버전 draft … 승인 시 직전 approved → superseded
draft|rejected ──폐기(사유)──▶ deprecated (review.discardedAt)
```

### 리뷰 결과

```text
null ──마지막 단계 승인──▶ pass | conditional
conditional ──열린(open·resolved) 지적사항 0──▶ pass (자동, 감사·알림)
```

### 지적사항

```text
open ──조치 담당자: 조치 내용(≥10자)──▶ resolved
resolved ──지적자·결재자: 확인──▶ closed
resolved ──지적자·결재자: 다시 열기(사유)──▶ open
open|resolved ──결재자: 수용(사유)──▶ accepted
```

생성 가능: 리뷰 최신 버전이 in_review 또는 approved일 때, 그 리뷰의 지정 결재자(모든 단계).

## 검증 규칙 요약

| 규칙 | 위치 | 문제 유형 |
| --- | --- | --- |
| (회차, 게이트)당 리뷰 1건 | 생성 | 409 `review-exists`(`data.code`) |
| 사용 중지 시스템·게이트, 종료 회차에 생성 불가 | 생성 | 422 `validation` |
| 미충족·해당 없음 설명 필수, 증빙 필요 항목 충족 시 증빙 ≥1 | 저장·사전 검사 | 422 `validation` |
| 필수 항목 미응답, 설계 요약 비어 있음, 앞 게이트 미통과 | 사전 검사 | 422 `not-ready`(`data.problems`) |
| 단계 결재자 미지정·자격 없음·중복 | 결재 요청 | 422 `stage-unfilled`·`stage-reviewer-invalid` |
| 현재 단계 아님 | 결정 | 409 `not-your-turn` |
| 현재 단계 결재자가 자격 상실 | 결정 | 409 `stage-reviewer-ineligible` + 요청자 할 일 |
| 근거 중 대체·폐기된 버전 | 결재 요청·단계 승인 | 422 `grounds-retired`(`data.citations`) |
| 회차 조회 권한 없음 | 회차 | 403 |
| conditional인데 열린 지적사항 0, 열린 high인데 pass | 마지막 승인 | 422 `result-invalid` |
| 지적사항 담당자가 리뷰를 볼 수 없음 | 지적사항 | 422 `validation` |
| 영업의 REV 일반 API 접근 | 정책 | 403 |
