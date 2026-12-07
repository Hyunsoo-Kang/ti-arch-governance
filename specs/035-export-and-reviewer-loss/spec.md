# 035 반출 권한 통일·비활성화 뒤 검토 정리

제품 책임자 결정(2026-12-07) 두 가지를 반영한다.

## 1. 반출 권한: "읽을 수 있으면 반출"

### 결정 (2026-12-07)

모든 영역(원칙·기준선·ADR·리뷰·컴플라이언스)이 같은 규칙을 쓴다: **플랫폼 관리자, 또는 어느 부문이든 아키텍트**가
**읽을 수 있는 것만** 반출한다.

### 이전

- 기준선·ADR·리뷰·컴플라이언스: `canExport(subject)` = 관리자 또는 아키텍트(부문 무관), 읽을 수 있는 것만 반출.
- 원칙만 커널 계약대로 `artifact.export` = 관리자 또는 **산출물 부문의 아키텍트**. 그래서 금융 아키텍트는 읽을 수 있는
  전사 공통 원칙도 반출하지 못했고, 카탈로그 전체 반출은 다른 부문 원칙이 하나라도 섞이면 403이었다. 코드에 "두 규칙의
  차이는 의도 확인이 필요하다"는 메모가 남아 있었다.

### 변경

- `apps/api/src/shared/authz/policy.ts`: 역할 조건은 `canExport(subject)` 한 곳. 산출물 단위 판정 `artifact.export`는
  `canExport(subject) && canRead(subject, resource)`로 그 위에 읽기 권한만 더한다. 의도 확인 메모를 지웠다.
- 원칙 카탈로그 반출(`principle-catalog.ts`)은 다른 영역처럼 `canExport`로 먼저 막고 읽을 수 있는 원칙만 모은다
  (원칙마다 따로 계산하던 `exportable`을 없앰). 원칙 상세의 `permissions.export`는 `artifact.export`(같은 규칙)를 쓴다.
- 문서: `specs/001-common-foundation/contracts/kernel.md` 반출 행, `specs/002-…/contracts/kernel-changes.md` 반출 행,
  `docs/architecture/05-cross-cutting.md`, 사용자 가이드 02·12.
- 웹: 원칙 카탈로그 인쇄 버튼은 이미 "아키텍트 또는 관리자"(`principle.create`·`users.manage`)로 그려 새 규칙과 같다.
  상세 화면은 API의 `permissions.export`를 그대로 쓴다. 바꿀 것 없음.

### 실패·경계

- 읽을 수 없는 원칙을 코드로 반출하려 하면 반출할 원칙이 없으므로 404(존재 숨김). 반출 역할이 없으면 403.

## 2. 사용자 비활성화: 먼저 비활성화, 검토 정리는 뒤에

### 결정 (2026-12-07)

비활성화는 항상 성공해야 한다. 상태 변경을 먼저 커밋하고, 그 사람이 검토자·결재자로 들어 있던 열린 검토 요청 정리는
커밋 뒤에 한다. 정리가 실패한 요청은 잃지 않고 관리자가 처리할 수 있게 남긴다.

### 이전

`SetUserStatusHandler`가 비활성화 트랜잭션 안에서 `user.deactivated`를 냈고, 구독자(세션 폐기 `OnUserDeactivated`, 검토
정리 `ReviewerLoss`)가 같은 트랜잭션에서 돌았다. 검토 정리가 실패하면 비활성화까지 롤백됐다. 역할 회수도
`user.role_revoked`로 같은 식이었다.

### 변경

- `Database.afterCommit(task)` (`apps/api/src/shared/prisma/transaction.ts`): 트랜잭션 안에서 부르면 **가장 바깥**
  트랜잭션이 커밋된 뒤 순서대로 실행하고(롤백되면 버림), 밖에서 부르면 바로 실행한다. 바깥 트랜잭션에 합류한 안쪽
  `transaction()`에서 예약해도 바깥 커밋 뒤에 돈다. 작업은 트랜잭션 밖에서 돌므로 그 안의 `transaction()`은 새
  트랜잭션을 연다.
- 이벤트를 실행 시점으로 나눴다(`users/application/access-events.ts`):
  - `user.deactivated` — 비활성화 트랜잭션 **안**. 구독자는 세션 폐기뿐. 세션 폐기는 보안상 반드시 비활성화와 함께여야
    하므로 원자적으로 둔다(폐기에 실패하면 비활성화도 하지 않는다 — 끊기지 않은 세션이 남지 않게).
  - `user.access_reduced { userId, cause: 'deactivated' | 'role_revoked' }` — 계정 변경 **커밋 뒤**
    (`db.afterCommit`). 구독자는 `ReviewerLoss`.
  - `user.role_revoked`는 없앴다(구독자가 검토 정리뿐이었음).
- `SetUserStatusHandler`·`RevokeRoleHandler`는 핸들러 한 곳에서 순서대로 읽힌다: 상태(회수)·감사 → (비활성화면) 세션
  폐기 → 커밋 뒤 정리 예약. users 모듈은 reviews·auth를 직접 부를 수 없어(reviews·auth가 users를 가져다 쓴다, 순환)
  이벤트로 잇되, 커밋 뒤라는 시점은 발행하는 자리의 `db.afterCommit`으로 드러낸다.
- 역할 회수도 같은 경로로 바꿨다: 회수·감사만 커밋하고 검토 정리는 커밋 뒤.

### 실패 동작 (`ReviewerLoss`)

- 열린 요청마다 **따로 트랜잭션**으로 정리한다. 한 요청이 실패하면 그 요청의 쓰기는 통째로 롤백되어 손대지 않은 채
  남고, 다른 요청 정리는 계속한다.
- 실패한 요청은 오류 로그(`ReviewerLoss`, 요청 ID·사용자 ID·원인)를 남기고 **활성 관리자 전원에게 할 일·알림**
  `reviewer_cleanup_failed`("{인용} 검토자를 직접 정리해 주세요", 산출물 화면 링크, 원인·요청 ID)를 준다. 관리자는
  산출물 화면에서 검토자를 바꾸거나 요청을 철회한다. 할 일 받는 사람은 users 모듈의 `AdminDirectory`로 구한다.
- 관리자 할 일 기록마저 실패하면(DB 장애 등) 오류를 삼키지 않고 호출자에게 올린다. 이때도 비활성화·회수는 이미
  커밋되어 남는다(응답은 오류, 로그에 요청 ID).
- 웹: 할 일 종류 이름 "검토자 정리 실패"(ko.json), 알림 아이콘, 홈 "내 차례" 분류에 추가.

## 계약·마이그레이션

- HTTP 계약(OpenAPI) 변경 없음. 할 일 `kind`는 자유 문자열이라 새 값만 늘었다.
- DB 마이그레이션 없음.

## 테스트

- 단위 `apps/api/src/shared/authz/policy.spec.ts` — 다른 부문 아키텍트가 읽을 수 있는 원칙(전사 공통·참여)은 반출,
  아키텍트가 아니면 읽을 수 있어도 반출 불가, 읽을 수 없으면 아키텍트도 불가, 역할 조건(관리자·아키텍트, 비활성·감사자 불가).
- 단위 `apps/api/src/shared/prisma/transaction.spec.ts` — `afterCommit`: 밖이면 즉시, 안쪽 트랜잭션에서 예약해도 바깥
  커밋 뒤, 작업 안의 `transaction()`은 새 트랜잭션, 롤백이면 실행 안 함.
- 통합 `apps/api/test/integration/principles.int.spec.ts` — 항공 아키텍트가 전사 공통 원칙을 상세(`permissions.export`)·
  단건·카탈로그로 반출, 못 읽는 금융 원칙은 404, 항공 수행팀은 403.
- 통합 `apps/api/test/integration/reviewer-loss.int.spec.ts` — 정상 경로: 비활성화 뒤 검토자에서 빠지고 남은 사람이
  모두 승인했으면 승인. 실패 경로(정리 도중 오류): 사용자 비활성·세션 폐기·감사는 남고, 요청은 그대로(검토자 대기,
  `in_review`, 제거 감사 없음), 관리자 할 일·알림 생성. 역할 회수 실패 경로도 같다.
- 기존 역할 회수 정상 경로는 `principles.int.spec.ts`의 "검토자가 자격을 잃으면…" 그대로 통과.
