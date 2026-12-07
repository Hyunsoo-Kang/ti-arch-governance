# 공통 커널·검토 모듈 변경 (003)

001 [kernel.md](../../001-common-foundation/contracts/kernel.md)과 002
[kernel-changes.md](../../002-architecture-principles/contracts/kernel-changes.md)에 대한 변경이다.

## ArtifactKernel

| 명령·조회 | 변경 |
| --- | --- |
| `addReference` / `setReferences` | 관계 `extends` 허용. 형식 검사는 영역 모듈이 한다 |
| `flagNeedsReview` | 신규. versionId, reason. 승인 버전에 재검토 필요를 붙이고 감사. 할 일은 호출 모듈이 만든다 |
| `addComment` | `anchor?: string`(최대 40자). 답글은 상위 값을 따른다 |
| `listComments` | 응답에 `anchor` 포함 |

## 검토 공통 모듈 `reviews` (신규, 002 원칙 모듈에서 이동)

공개 서비스 `ReviewWorkflow`. 원칙·기준선 모듈이 자기 프로필로 호출한다.

| 명령·조회 | 설명 |
| --- | --- |
| `recordEditor(versionId, userId)` | 본문 저장 성공 뒤 같은 트랜잭션에서 편집자 기록 |
| `candidates(type, code, versionNo)` | 검토 자격자(같은 영역·범위 아키텍트, 작성자·편집자 제외)와 각자의 부문 |
| `request(actor, type, code, versionNo, reviewerIds)` | 프로필 사전 검사 → 요청 생성 → 커널 전이 → 참여자 → 할 일 |
| `addReviewer` / `removeReviewer` | 002 FR-009a |
| `decide(actor, type, code, versionNo, decision)` | 전원 승인 시 커널 승인 + 프로필 `onApproved` |
| `withdraw` | 철회, 승인 초기화 |
| `requestDeprecation(actor, type, code, reason, replacementCode?, reviewerIds)` | 폐기 요청(전원 승인 시 커널 `deprecate` + 프로필 `onDeprecated`) |
| `state(type, code, versionNo)` | 열린 요청·검토자 결정·이력(상세 화면용) |

등록 지점 `ReviewProfile`:

| 항목 | 원칙(PRN) | 기준선(BSL) |
| --- | --- | --- |
| `type` | `PRN` | `BSL` |
| `scopeOf(body)` | `principle@1.scope` | `baseline@1.scope` |
| `checkReady(version)` | 네 항목 필수, 관련 원칙 상태 | 근거·항목·겹침·기한·기반·근거 덮개 |
| `onApproved(version)` | 카탈로그 순위 부여 | 항목 행 확정 확인, 다음 항목 번호 유지 |
| `onDeprecated(artifact, replacement)` | 순위 제거, 대체 원칙 기록 | 대체 기준선 기록 |
| `inbox` | `principle_review`·`principle_rejected`·`principle_reviewer_needed`·`principle_approved` | `baseline_review`·`baseline_rejected`·`baseline_reviewer_needed`·`baseline_approved` |
| `link(code, versionNo)` | `/principles/{code}` | `/baselines/{code}` |

- 영역 표지 `insideArea(type, fn)`: 002 `insidePrinciples`를 일반화한다. 각 영역의 `TransitionRule`은 표지가 없는 직접
  커널 전이·폐기를 거부한다.
- 자격 상실(`user.role_revoked`·`user.deactivated`) 구독은 이 모듈이 한 번만 한다. 035(2026-12-07)부터는 계정 변경이 커밋된
  뒤 내는 `user.access_reduced` 하나를 구독한다.
- 002 원칙 API·응답 모양·할 일 종류 문자열은 바뀌지 않는다. 002 통합·E2E 테스트가 그대로 통과해야 한다.

## 권한 정책 추가

| 행위 | 판정 |
| --- | --- |
| `technology.create` | `architect`(영역 무관) 또는 `admin` |
| `technology.manage`(수정·사용 중지·병합) | `admin` |
| 기준선 작성·편집·검토·반출 | 원칙과 같은 규칙(영역 + 범위 부문의 아키텍트), 유형만 BSL |

## 도메인 이벤트

| 이벤트 | 변경 |
| --- | --- |
| `technology.merged` | 신규(감사용). 페이로드 `fromId`, `intoId` |
| `artifact.version_approved` / `artifact.deprecated` | 변경 없음. `grounds`·`extends` 하위 참조도 기존 전파 대상 |
