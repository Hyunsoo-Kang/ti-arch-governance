# Research: 아키텍처 컴플라이언스 평가

모든 결정은 001~005의 구조를 전제로 한다.

- 구조: Modular Monolith, 커널 공개 API
- 검토 공통 모듈: ADR-0020·0021, 단계 결재 ADR-0022
- 공유 목록: 기술·시스템 목록
- 기준선 판정: `BaselineConformance`
- 리뷰: 리뷰 본문 `rev@1`과 지적사항

spec 미결 항목은 없다(명확화 3건 반영). 아래는 계획 단계에서 정한 설계 결정이다.

## C1. 모듈 경계와 이름

- **Decision**: 새 Bounded Context `compliance` 모듈(`apps/api/src/modules/compliance`)을 둔다.
  - API 경로: `/compliance/assessments`, `/compliance/campaigns`, `/compliance/templates`, `/compliance/dashboard`, `/systems/{id}/compliance`.
  - 화면 경로: `/compliance`(현황판), `/compliance/assessments`(목록), `/compliance/{code}`(상세).
  - 평가표·결재선 틀·회차는 컴플라이언스만 쓰는 기준 데이터이므로 이 모듈이 소유한다.
- **Rationale**: 영역 1개 = 모듈 1개(헌장). 리뷰(`gate-reviews`)의 체크리스트 템플릿과 평가표는 별개 데이터다(spec 가정). 둘은 같은 근거를 공유할 뿐이다.
- **Alternatives**: `gate-reviews`의 템플릿·회차 테이블을 일반화해 함께 쓰기 — 기각.
  - 쓰임새가 다르다: 게이트 순서, 시스템별 회차, 부문 단위 회차.
  - 리뷰가 컴플라이언스 규칙(등급 기준값)을 알게 된다.
  - 헌장 V의 "미리 일반화 금지"와도 어긋난다.

## C2. 평가 본문 `cmp@1`

- **Decision**: 커널 `ArtifactVersion.body`에 zod로 검증하는 `cmp@1`을 둔다.
  - `technologies[{ technologyId, source: adr|review|manual, from? }]`
  - `removedTechnologies[{ technologyId, reason }]`
  - `items[{ key, self, judgment, exception }]`
    - `key`는 `K-n`(평가표 항목) 또는 `B-n`(기준선 대조 항목).
    - `self`: `{ answer: met|unmet|na|null, note, links[], citations[] }`
    - `judgment`: `{ value: compliant|noncompliant|exception|na|null, note, citations[] }`
    - `exception`: `{ kind: adr|own, adrCitation?, reason?, expiresOn? }` 또는 null
  - `baselineItems[{ no, technologyId, citation, level, division, adrCandidate? }]`
  - 제목·범위·연결은 커널이 가진다: 제목은 커널 `title`(기본 "시스템 · 회차"), 범위는 커널 부문(시스템 소속 부문 1개). 시스템·회차는 평가 행이 가진다(C3).
- **Rationale**: 응답·판정·예외를 본문에 두면 커널 규칙만으로 다음이 된다. 그래서 평가 모듈이 다시 구현할 필요가 없다.
  - 결재 중 잠금
  - 승인본 불변(FR-030)
  - 버전 비교(FR-042)
  - 재평가 복사(FR-038)
- **Alternatives**: 응답을 별도 테이블에 두기 — 기각. 잠금과 버전 복사를 다시 구현해야 한다. 현황판·역조회용 행은 승인 시점에만 만든다(C9).

## C3. 평가 행과 고유성

- **Decision**:
  - 평가 행: `compliance_assessment(artifact_id PK, system_id, campaign_id NULL, template_id, assessor_id, self_checker_id NULL, next_action_no, discarded_at)`.
  - 고유: (campaign_id, system_id)에 `campaign_id IS NOT NULL AND discarded_at IS NULL` 부분 고유 인덱스(FR-007·FR-039).
  - 수시 평가는 `campaign_id = NULL`이며 고유 제약이 없다.
  - 시스템은 생성 시점 ID를 둔다. 조회할 때 `resolve(mergedIntoId)`로 남는 시스템에 묶는다(004 D10, spec 경계 사례).
- **Rationale**: 담당 지정·시정 조치 번호·폐기는 승인 이후에도 바뀐다. 그래서 불변 버전이 아니라 평가 행이 가진다.

## C4. 버전별 행 — 고정 버전·자가 점검 제출·결과

- **Decision**: `compliance_version(version_id PK, template_version_id, line_version_id, self_submitted_at, self_submitted_by, self_by_architect, rate, grade, counts jsonb, approved_at)`.
  - 평가표·결재선 틀 버전 고정(FR-006): 회차 시작 시점의 버전. 재평가에서도 같은 버전을 쓴다(FR-038).
  - 자가 점검 제출 상태(FR-011): 버전 본문이 아니라 이 행이 가진다. 같은 초안을 수행팀과 아키텍트가 차례로 편집하는데, 제출 여부는 본문 내용이 아니라 흐름 상태이기 때문이다.
  - 준수율·등급(FR-033): 마지막 단계 승인 시점에 계산해 저장한다. 승인 후에는 바뀌지 않는다.
- **Rationale**: 결과를 승인 시점 행에 두면 화면·반출·현황판이 같은 값을 읽는다(SC-006).

## C5. 자가 점검과 판정의 편집 분리

- **Decision**: 초안 저장 API를 둘로 나눈다. 둘 다 커널 낙관적 락(`If-Match`)을 같은 버전 etag로 쓴다(FR-015).
  - `PATCH …/self-check`
    - 쓸 수 있는 사람: 자가 점검 담당. 자가 점검 담당이 없으면 평가 담당.
    - 바꾸는 범위: `items[].self`와 사용 기술. 제출 뒤에는 거부.
  - `PATCH …/judgment`
    - 쓸 수 있는 사람: 평가 담당과 같은 부문 아키텍트.
    - 바꾸는 범위: `items[].judgment`·`exception`과 사용 기술.
    - 쓸 수 있는 시점: 자가 점검 제출 후, 또는 자가 점검 담당이 없을 때(FR-014).
  - 서버는 받은 범위만 덮어쓰고 나머지 본문은 보존한다. 같은 버전을 동시에 쓰면 409로 거부하고 최신 본문을 돌려준다.
  - 보완 요청(FR-011, 사유 10자 이상)은 `self_submitted_at`을 지운다. 감사와 자가 점검 담당 할 일을 남긴다.
- **Rationale**: 역할마다 고칠 수 있는 칸을 서버가 강제한다. UI 숨김은 권한 통제가 아니다(헌장 II). 흐름상 두 사람이 같은 칸을 동시에 고치지 않는다.

## C6. 근거 — 평가표 항목 근거를 커널 참조로 복사

- **Decision**:
  - 평가표 항목의 근거는 평가표 버전 jsonb에 둔다: `{ code, versionNo, itemNo? }`. 이것은 005 R4와 같다.
  - 다른 점: 평가 버전을 만들 때(회차 시작·수시 평가·재평가) 항목 근거와 기준선 대조 근거를 커널 `grounds` 참조로 복사한다.
  - 기준선 항목 번호는 `compliance_ground_item(version_id, reference_id, item_no)`에 둔다. 리뷰·ADR 근거 항목과 같은 모양이다.
  - 커널 참조가 있으므로 개정·폐기·대체 전파(`artifact.version_approved`·`deprecated`)가 그대로 동작한다(FR-037). 대체·폐기된 근거로 결재를 요청하는 것도 커널 검사가 막는다(FR-027·FR-029).
  - 평가표 자체의 근거 변경은 평가 모듈이 같은 이벤트를 구독해 처리한다. 현재 평가표 버전에 그 산출물 인용이 있으면 플랫폼 관리자 할 일 `cmp_template_ground_changed`를 만든다(FR-048, 005 R10과 같음).
- **Rationale**:
  - 평가는 근거가 바뀌면 재검토가 필요한 승인 산출물이다. 리뷰의 템플릿처럼 jsonb만 두면 전파를 다시 구현해야 한다.
  - 평가표는 산출물이 아니므로 커널 참조를 쓰지 않는다.

## C7. 증빙 인용 — 리뷰·ADR 참조

- **Decision**: 커널 `ReferenceRelation`에 `evidence`(증빙)를 더한다(001 참조 종류 "증빙", FR-017).
  - 평가 버전 → 리뷰 버전, 평가 버전 → ADR 버전 인용은 `evidence` 참조 하나로 저장한다. 리뷰 하나에서 여러 항목을 인용해도 참조는 하나다.
  - 세부 인용(체크리스트 항목 `C-n`, 지적사항 `F-n`, 어느 평가 항목에서 인용했는지)은 `compliance_citation(version_id, reference_id, item_key, part: self|judgment|exception, target: checklist|finding|adr, target_no)`에 둔다.
  - 커널 전파는 relation과 무관하게 동작한다. 그래서 인용한 리뷰·ADR이 개정·대체되면 재검토 필요가 붙는다(FR-037).
  - 지적사항 인용은 번호만 고정한다. 지적사항은 버전 없는 업무 기록이므로 화면에서 현재 상태를 함께 보인다(US3 시나리오 3).
- **Rationale**: 001 FR-026의 양방향 조회를 커널 하류 조회(`downstream`)로 그대로 얻는다(FR-018).
- **Alternatives**: `relates` 재사용 — 기각. 근거·증빙을 구분하지 못한다. 또 (from, to, relation) 고유 제약 때문에 같은 ADR을 근거와 증빙으로 동시에 인용할 수 없다.

## C8. 참고 증빙과 사용 기술 초기값 — 다른 모듈의 공개 서비스

- **Decision**: 모듈 간 호출은 공개 서비스로만 한다(ADR-0004).
  - `gate-reviews`가 `ReviewEvidence`를 내보낸다.
    - `forSystem(systemId, viewer)`: 시스템의 리뷰 중 게이트마다 최신 승인 버전을 고른다. 각 체크리스트 항목은 `{ citation, itemNo, question, answer, note, grounds[] }`, 각 지적사항은 `{ no, title, severity, status, grounds[] }`로 준다. 주요 사용 기술 `technologyIds`도 준다. 볼 수 있는 리뷰만 낸다(FR-016, US3-4).
    - 항목 근거는 체크리스트 템플릿 버전 jsonb에서 읽는다. 평가 모듈은 같은 근거 키(`code`, `itemNo`; 원칙은 `code`)로 맞춘다. 버전은 맞추지 않는다. 같은 원칙·기준선 항목이면 다른 버전 응답도 보이되, 버전을 함께 표시한다.
  - `decisions`가 `AdrExceptions`를 내보낸다.
    - `forSystem(systemId)`: 그 시스템을 대상으로 한 승인 ADR 버전마다 `{ citation, technologyIds, exception: { reason, conflicts[] } | null }`을 준다. 조회용 행 `adr_system`·`adr_technology`를 쓴다.
  - 사용 기술 초기값(FR-019) = ADR 관련 기술 ∪ 리뷰 주요 사용 기술. 출처는 처음 나온 곳으로 기록한다.
- **Rationale**: 리뷰 본문·ADR 본문 해석은 각 모듈만 한다. 공개 서비스로 막으면 컴플라이언스가 다른 모듈의 본문 구조에 묶이지 않는다.

## C9. 기준선 대조와 예외 후보

- **Decision**:
  - 기준선 대조: `BaselineConformance.check({ divisionCodes: [시스템 부문], technologyIds })`를 그대로 쓴다(FR-020, 004 FR-008과 같은 규칙).
    - 초안의 사용 기술이 바뀌면 서버가 저장할 때 다시 계산한다. 결과로 본문 `baselineItems`와 `B-n` 항목을 맞춘다.
    - (기술, 인용) 쌍이 같으면 번호와 판정을 유지하고, 사라진 쌍은 버리며, 새 쌍은 다음 번호를 받는다. 번호는 줄지 않는다.
  - 예외 후보(FR-021): `AdrExceptions`에서 그 기술 × 인용을 `exception.conflicts`에 가진 승인 ADR을 찾는다. 있으면 `adrCandidate`로 적고 판정 초기값을 "예외 승인 + ADR 인용"으로 채운다. 사람이 저장해야 확정이다.
  - 마지막 단계 승인 직전(`beforeApproved`, FR-029): 같은 계산을 다시 한다. 요청 이후 새 어긋남이 생겼으면 409 `assessment-stale`로 막고, 평가 담당에게 요청 철회와 할 일을 남긴다. 이것은 기준선의 `beforeApproved`(004)와 같은 방식이다.

## C10. 결재 — 단계 결재 프로필

- **Decision**: 검토 공통 모듈의 `ReviewProfile`(type `CMP`)로 등록한다.
  - `approvalStages`: 고정된 결재선 틀 버전의 단계를 쓴다. 영역 요건 + 부문 요건 = 시스템 소속 부문이며, 전사 공통은 전사 범위다.
  - 제외 대상은 요청자·편집자다(검토 공통 `editors` = 그 버전을 저장한 사람). 자가 점검 담당은 응답을 저장해야 제출할 수 있으므로 이미 편집자에 들어간다(FR-028). 다만 담당자로 지정만 되고 저장하지 않은 경우가 있다. 이 경우를 위해 검토 공통에 선택 훅 `excludedReviewers?(version, code)`를 더한다. 후보 계산과 요청 검증(`stage-reviewer-invalid`)이 이 훅의 사용자를 요청자·편집자와 함께 뺀다(kernel-changes).
  - `checkReady`(FR-027): 사전 검사 목록을 돌려준다(005 readiness와 같은 모양).
  - `reviewerRequirements`(FR-024): 컴플라이언스 예외(b)가 있는 항목마다 근거 기준선·원칙의 영역 × 적용 범위 요건을 낸다. 이것은 004 FR-008a와 같은 메커니즘이다. 단계 방식 요청에도 이 요건 검사가 적용되는지 통합 테스트로 확인한다. 적용되지 않으면 검토 공통에서 단계 요청 경로에 기존 `requireRequirements`를 호출하게 고친다.
  - `beforeApproved`: C9 재검사.
  - `approvedStatus?(version)`: 예외 승인 항목이 있으면 `waived`, 없으면 `approved`. 이것이 커널 변경이며, 검토 공통의 승인 전이가 이 값을 쓴다(FR-025).
  - `afterApproved`: 다음을 같은 트랜잭션에서 한다(C11).
    - 결과 계산·저장
    - 조회용 행 작성
    - 컴플라이언스 예외 행 작성
    - 직전 승인본 superseded(커널)
- **Rationale**: 자기 승인 금지·댓글 확인·자격 상실·철회·할 일·감사를 다시 구현하지 않는다(ADR-0020·0022). 커널은 이미 `waived`를 승인 효력 상태(`APPROVING_STATUSES`)로 다루므로, 검토 공통의 전이 대상만 넓히면 된다.

## C11. 준수율·등급 계산

- **Decision**: 도메인 순수 함수 `scoreOf(items, { requiredKeys, threshold })`.
  - 반환: `{ rate: number|null, grade: compliant|partial|noncompliant|null, counts: { compliant, noncompliant, exception, na, total } }`.
  - 준수율 = (준수 + 예외) ÷ (전체 − 해당 없음) × 100. 소수 첫째 자리에서 반올림하고, 정수 천분율로 저장한다(875 = 87.5%).
  - 분모가 0이면 rate·grade는 null이다.
  - 필수 항목(B-n 포함) 중 미준수가 있으면 등급은 noncompliant다. 없으면 threshold(평가표 버전, 기본 900) 이상은 compliant, 미만은 partial이다.
  - 화면 미리보기(결재 요청·사전 검사), 승인 저장, 반출, 현황판이 모두 이 함수 또는 그 저장값을 쓴다(SC-006).
- **Rationale**: 부동소수 차이로 화면과 현황판 값이 갈리지 않게 정수로 저장한다.

## C12. 승인 시점 조회용 행 (현황판·역조회)

- **Decision**: 승인 시점에 다음 행을 쓴다.
  - `compliance_judgment(version_id, item_key, value, required)`: 항목마다 1행.
  - `compliance_judgment_ground(version_id, item_key, ground_artifact_id, ground_version_no, ground_item_no NULL)`: 항목 × 근거.
  - 현황판의 "미준수 상위 근거 10개"(FR-043)와 원칙·기준선 상세의 역조회(FR-047)는 이 행과 평가의 현재 유효 승인 버전(approved·waived)을 조인한다.
  - 대체된 승인본은 제외한다. 집계 테이블은 두지 않는다.
- **Rationale**: 평가 3,000건 × 항목 15~30이면 승인본 행은 최대 10만 행 수준이다. 인덱스만으로 2초 안에 집계된다(SC-003). 초안의 판정은 집계하지 않는다.

## C13. 컴플라이언스 예외와 만료

- **Decision**:
  - 승인 시 예외 항목마다 `compliance_exception(id, assessment_id, version_id, item_key, kind adr|own, adr_artifact_id, adr_version_no, reason, expires_on, expiring_notified_at, expired_at)`을 쓴다. 상태는 행 하나로 판단한다: 유효 = 그 버전이 현재 승인본이고, 만료일 ≥ 오늘(KST)이거나 ADR형.
  - 만료일: 한국 시간 날짜. 승인일로부터 12개월을 넘으면 저장할 때 거부한다(FR-023).
  - 다음 평가 미리 채우기(FR-026): 같은 시스템의 직전 승인 평가에서 같은 근거 키를 가진 항목의 유효 예외를 인용 후보로 채운다. 만료된 예외는 "이전 예외 만료됨" 안내만 붙인다.
    - 근거 키: K-n은 평가표 항목 번호, B-n은 (기술, 기준선 코드, 항목 번호).
- **Alternatives**: 예외를 별도 산출물로 관리 — 기각. spec은 예외를 평가 항목의 일부로 정의한다.

## C14. 시정 조치

- **Decision**:
  - `compliance_action(id, assessment_id, no, title, body, item_keys text[], assignee_id, due_on, status open|resolved|closed, reminded_at, overdue_at, created_by, …)`.
  - `compliance_action_event(action_id, kind, actor_id, note, links jsonb, at)`.
  - 리뷰 지적사항(005 R7)과 같은 구조로, 버전에 묶지 않는다(FR-035).
  - 번호는 `compliance_assessment.next_action_no`로 매긴다.
  - 만들 수 있는 사람과 시점:
    - 평가 담당과 공동 판정자는 초안(판정 단계)에서 만든다.
    - 결재자는 결재 중·승인 후에 만든다.
    - 관련 항목은 그 버전에서 미준수로 판정된 항목이어야 한다.
  - "시정 완료"(FR-036): 평가의 모든 조치가 종결이면 조회할 때 계산해 보인다. 저장하지 않는다.
  - 결재 요청 사전 검사: 미준수 항목마다 그 항목을 `item_keys`에 가진 열린·조치함·종결 조치가 1개 이상 있어야 한다(FR-027).
  - 재평가 버전도 같은 평가의 조치를 그대로 보인다.
- **Rationale**: 005의 지적사항 코드를 복사하지 않고 같은 모양을 따른다. 두 영역의 규칙이 다르다(심각도·수용 없음, 결과 자동 전환 없음). 그래서 공통화하지 않는다(헌장 V).

## C15. 영업 노출 (FR-041, SC-008)

- **Decision**: 정책 `canRead`의 REV 좁힘(005 R8)을 CMP에도 적용한다. 그 부문에서 영업 역할만 가진 사용자는 일반 산출물·버전·댓글·반출 API를 거부당한다.
  - 대신 영업은 컴플라이언스 모듈의 목록·상세·현황판·시스템 화면에서 `AssessmentProgress`만 받는다. 담긴 값: ID·시스템·회차·상태·결재 진행·등급·준수율·시정 조치 수.
  - 결재 요청 전 평가는 영업에게 존재하지 않는 것처럼 404를 준다.
  - 현황판의 "미준수 상위 근거"는 근거 코드와 건수만 보인다. 근거는 공개 산출물이고 평가 내용이 아니다. 영업도 건수는 보되, 클릭해서 가는 목록은 Progress 모양이다.
  - ⌘K: 영업에게는 ID·시스템·회차 이름만 보인다.
- **Rationale**: 가림을 서버 응답 모양으로 강제한다. 새 필드가 생겨도 영업 응답으로 새지 않는다.

## C16. 회차와 배정

- **Decision**:
  - 회차 테이블: `compliance_campaign(id, name, due_on, template_id, template_version_id, line_version_id, division_codes text[], status draft|open|closed, created_by, started_at, closed_at)`.
    - `lower(name)` 고유.
    - `template_version_id`·`line_version_id`는 시작할 때 고정하며, 준비 중에는 NULL이다.
  - 대상 테이블: `compliance_campaign_target(campaign_id, system_id, assessor_id, self_checker_id NULL)`.
  - 시작(FR-006): 대상마다 평가(커널 산출물 CMP + 평가 행 + v1 초안 + 버전 행 + 근거 참조)를 만든다. 시스템 30개 기준 한 트랜잭션이며, SC-002 기준 5초 이내다. 시스템이 그보다 많으면 50개씩 끊은 연속 트랜잭션으로 만든다. 같은 요청 안에서 끝나며, 실패하면 남은 대상만 다시 시작할 수 있다(멱등: 이미 평가가 있는 대상은 건너뜀).
  - 진행 중 회차에 대상을 더하면 그 대상만 같은 방식으로 만든다. 평가표는 회차에 고정된 버전을 쓴다.
  - 담당 기본값:
    - 평가 담당: 회차를 만든 사람이 대상별로 정한다. 기본은 그 부문 아키텍트 중 첫 번째다.
    - 자가 점검 담당: 기본은 그 시스템의 최신 리뷰 요청자다.
    - 평가 담당이 둘 다 바꿀 수 있다(FR-009).
  - 아키텍트가 만드는 회차는 자기 부문만 대상으로 할 수 있다(FR-005).
- **Rationale**: 서버리스 함수 시간 한도 안에서 끝나고 상주 워커가 없다(헌장 제약).

## C17. 기한·만료 알림 Cron

- **Decision**: Vercel Cron 하나를 더한다: `/api/v1/internal/cron/compliance-deadlines`, 매일 08:20 KST(`20 23 * * *`).
  - 회차 마감 7일 전: 미제출 자가 점검 담당과 미승인 평가 담당에게 알림 1회(`compliance_assessment.due_reminded_at`).
  - 마감 지남: 할 일 `dueAt`으로 정렬하며, 화면은 요청 시점에 "기한 초과"를 계산한다.
  - 시정 조치 기한 3일 전: 알림 1회(`reminded_at`). 기한 지남: 할 일 1회(`overdue_at`).
  - 예외 만료 30일 전: 평가 담당에게 알림 1회(`expiring_notified_at`). 만료일: 할 일 1회(`expired_at`).
  - 기존 cron과 같은 보호(CRON_SECRET)를 쓰며 멱등이다(`*_at` 열).
- **Rationale**: 예약 실행이 필요한 일은 "한 번만 보내는 알림"뿐이다. 나머지는 요청 시점에 계산한다.

## C18. 할 일·알림 종류

- **Decision**: 검토 공통 종류는 CMP 프로필의 `kinds`로 둔다: `cmp_review`, `cmp_stage_turn`, `cmp_rejected`, `cmp_approved`, `cmp_reviewer_needed`. 영역 종류는 다음과 같다.
  - `cmp_assigned`(회차 시작 — 평가 담당·자가 점검 담당)
  - `cmp_self_submitted`(평가 담당)
  - `cmp_self_returned`(보완 요청)
  - `cmp_due`(마감 임박·초과)
  - `cmp_action_assigned`, `cmp_action_due`, `cmp_action_resolved`(확인 요청), `cmp_action_reopened`
  - `cmp_exception_expiring`, `cmp_exception_expired`
  - `cmp_template_ground_changed`
  - 재검토 필요는 커널 공통 종류를 쓴다.
  - 웹 `KINDS`·감사 `TONES`에 아이콘·색을 더한다(005 T066과 같음).

## C19. 설정값

- **Decision**: 등급 기준값(90%)만 평가표 버전 필드(`pass_threshold`, 천분율)로 두어 관리자가 바꾼다(FR-032). 다음 값은 도메인 상수로 두며 관리자 설정 화면을 만들지 않는다.
  - 예외 최대 12개월
  - 예외 만료 알림 30일 전
  - 회차 마감 알림 7일 전
  - 시정 조치 기한 알림 3일 전
- **Rationale**: spec 가정이 "계획 단계에서 정한다"고 남긴 항목이다. 바꿀 요구가 생기기 전에는 설정 화면을 만들지 않는다(헌장 V).

## C20. 현황판·목록·시스템 화면 조회

- **Decision**:
  - 목록(FR-040): 커널 산출물 + 평가 행 + 버전 행을 조인한다. 결재 진행은 열린 요청의 reviewer stage로 계산한다(005 R13과 같음).
  - 현황판(FR-043): (회차 또는 기간) × 부문에 대해 쿼리 4개를 한 요청으로 돌린다.
    - 진행률·등급 분포·평균 준수율
    - 미준수 상위 근거(C12)
    - 만료 임박 예외(C13)
    - 기한 지난 시정 조치
  - 볼 수 있는 평가만 집계한다. 범위는 정책의 부문 필터를 SQL 조건으로 넣는다.
  - 인덱스:
    - assessment(campaign_id), assessment(system_id)
    - judgment(value), judgment_ground(ground_artifact_id, ground_item_no)
    - exception(expires_on), action(assessment_id, status), action(status, due_on)
  - 시스템 화면(FR-044): `/systems/{id}/compliance`. 회차별 승인 평가의 등급·준수율 추이, 유효 예외, 열린 시정 조치를 보인다. 리뷰 게이트 현황과는 탭 링크로 오간다.
- **Rationale**: 평가 3,000·시스템 200·회차 20(SC-003)은 집계 테이블 없이 충분하다. 005의 perf seed와 같은 방식으로 seed를 만들어 확인한다.

## C21. 반출

- **Decision**: 브라우저 인쇄를 쓴다(005와 같음).
  - 평가 반출: `/compliance/{code}/print?v=`.
  - 회차 요약 반출: `/compliance/campaigns/{id}/print`. 부문별 등급·준수율 표다.
  - 반출 전에 `POST …/export`가 감사를 남기고 반출자·시각을 돌려준다. 화면은 이 값을 워터마크에 쓴다(FR-050).
  - 영업은 반출 권한이 없다.

## C22. 시드

- **Decision**: 마이그레이션이 아니라 `seed:compliance` 스크립트로 넣는다. 운영에는 사용자가 직접 실행한다.
  - 기본(FR-004):
    - 예시 평가표 "운영 시스템 정기 점검" 10항목. 근거는 운영에 있는 승인 원칙·기준선이 있으면 인용하고, 없으면 비운다.
    - 결재선 틀: 1단계 TA, 2단계 영역 무관.
  - `demo`: 회차 1개, 시스템 3개 평가(준수·부분 준수·미준수), 예외·시정 조치.
  - `perf`: 평가 3,000·시스템 200·회차 20. 운영에서는 거부한다.
