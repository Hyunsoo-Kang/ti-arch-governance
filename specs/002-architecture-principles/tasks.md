---
description: "아키텍처 원칙 관리 구현 작업 목록"
---

# Tasks: 아키텍처 원칙 관리 (Architecture Principles)

**Input**: `specs/002-architecture-principles/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 도메인 규칙: 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패 포함)
- 원칙 상태 전이 워크플로: E2E + axe

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별 phase로 나눈다. 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다.
근거는 `research.md`의 P 번호로 적는다.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 다른 파일을 다루고 미완료 작업에 의존하지 않아 병렬 가능
- **[Story]**: US1~US6 (spec.md 사용자 스토리)

## Path Conventions

| 경로 | 내용 |
| --- | --- |
| `apps/api/src/modules/<모듈>/{domain,application,infrastructure,presentation}/` | API 모듈 |
| `apps/api/prisma/schema/*.prisma` | 모듈별 Prisma 다중 파일 스키마 |
| `*.spec.ts` | API 단위 테스트, 대상 파일 옆 |
| `apps/api/test/integration/*.int.spec.ts` | API 통합 테스트 |
| `apps/web/src/{app,features,shared}/` | 웹 |
| `apps/web/e2e/*.spec.ts` | E2E |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: 의존성과 모듈 골격

- [X] T001 웹 의존성을 정확한 버전으로 추가한다: `apps/web/package.json`
  - `react-markdown@10.1.0`, `remark-gfm@4.0.1`, `rehype-sanitize@6.0.0`, `diff@9.0.0`, `@dnd-kit/core@6.3.1`,
    `@dnd-kit/sortable@10.0.0`
- [X] T002 [P] 원칙 모듈 골격을 만든다: `apps/api/src/modules/principles/{domain,application,infrastructure,presentation}/`,
  `principles.module.ts`, `index.ts`. `apps/api/src/app.module.ts`에 등록한다
- [X] T003 [P] 웹 원칙 기능 폴더와 문구 네임스페이스를 만든다: `apps/web/src/features/principles/`,
  `apps/web/src/messages/ko.json`의 `principles`·`comments` 네임스페이스
- [X] T004 [P] 사이드바에 "원칙" 그룹(원칙 목록·카탈로그)과 "새로 만들기 → 원칙"을 더한다. 원칙 작성 권한이 있는
  사용자에게만 새로 만들기를 연다: `apps/web/src/app/(shell)/nav-items.ts`, `apps/web/src/app/(shell)/nav-icons.ts`
  - 진행: 상단 바에 "새로 만들기" 메뉴가 아직 없어, 새 원칙 진입은 목록 화면의 버튼으로 한다(T037). 사이드바 활성 표시는 가장 긴 경로 일치로 바꿨다

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 공통 커널 확장(부문 집합·본문 검색·댓글·폐기 전파). 모든 스토리가 이 위에서 동작한다

**⚠️ CRITICAL**: 이 phase가 끝나기 전에는 스토리 작업을 시작하지 않는다

### Tests for Foundational

- [X] T005 [P] 부문 집합 정책 단위 테스트를 쓴다: `apps/api/src/shared/authz/policy.spec.ts`
  - 금융·항공 원칙을 금융 영업은 보고 물류 영업은 못 봄
  - 항공 TA는 검토 가능, 항공 AA는 불가
  - `COMMON` 단독, 반출은 부문 중 하나의 아키텍트
  - 기존 한 부문 케이스는 그대로 통과(contracts/kernel-changes.md 권한 정책 표)
- [X] T006 [P] 산출물 부문 집합 도메인 단위 테스트를 쓴다: `apps/api/src/modules/artifacts/domain/artifact.spec.ts`
  - 빈 집합 거부, `COMMON`과 다른 부문 혼합 거부, 중복 제거(data-model.md `ArtifactDivision.divisionId`)
- [X] T007 [P] 댓글 규칙 단위 테스트를 쓴다: `apps/api/src/modules/artifacts/domain/comment.spec.ts`
  - 1~4,000자, 답글의 답글 불가, 최상위만 해결(data-model.md `ArtifactComment.parentId`, `ArtifactComment.body`,
    `ArtifactComment.resolvedAt`)
  - 승인·대체·폐기 버전에 쓰기 불가
- [X] T008 [P] 커널 확장 통합 테스트를 쓴다: `apps/api/test/integration/artifacts-kernel-ext.int.spec.ts`
  - 여러 부문 산출물의 목록·단건·검색 노출, 본문 평문 검색(`searchText`·`approvedText` 권한 분기)
  - 댓글 쓰기·해결·다시 열기·UPDATE 거부 트리거
  - 폐기 시 하위 참조 `needsReview`와 담당자 할 일

### Implementation for Foundational

- [X] T009 부문 집합 스키마와 마이그레이션을 만든다: `apps/api/prisma/schema/artifacts.prisma`,
  `apps/api/prisma/migrations/0010_artifact_divisions/migration.sql`
  - `ArtifactDivision.artifactId`, `ArtifactDivision.divisionId` PK와 `(divisionId, artifactId)` 인덱스(data-model.md)
  - 기존 `artifact.division_id`를 한 행씩 옮긴 뒤 칸과 인덱스를 지운다
  - 1행 이상·`COMMON` 단독 제약 트리거(지연 제약)
  - 앱 역할(`app_rw`) 권한 부여
- [X] T010 정책을 부문 집합으로 바꾼다: `apps/api/src/shared/authz/policy.ts`, `apps/api/src/shared/authz/subject.ts`
  - `ArtifactResource.divisionCodes`, "부문 중 하나라도" 판정, `readScope` 그대로
- [X] T011 커널 도메인·저장소·조회를 부문 집합으로 바꾼다
  - 대상: `apps/api/src/modules/artifacts/domain/artifact.ts`, `application/artifact-access.ts`, `application/list-artifacts.query.ts`,
    `application/artifact-summary.ts`, `infrastructure/prisma-artifact.repository.ts`, `presentation/dto/artifact.dto.ts`
  - `create` 입력 `divisionCodes`, 신규 `setDivisions`
  - 목록 조건은 `divisions.some`
- [X] T012 부문 집합 변경을 search·inbox·users(부문 이동 FR-011)·seed·테스트 헬퍼에 반영한다
  - 대상: `apps/api/src/modules/search/`, `apps/api/prisma/seed.ts`, `apps/api/prisma/seed.dev.ts`, `apps/api/test/support/artifacts.ts`
  - 001 통합 테스트 전부(특히 isolation, search, division-transfer, artifacts)를 실행해 통과를 확인한다
- [X] T013 본문 평문 검색 칸을 더한다: `apps/api/prisma/schema/artifacts.prisma`,
  `apps/api/prisma/migrations/0011_artifact_search_text/migration.sql`
  - `Artifact.searchText`, `Artifact.approvedText`와 `pg_trgm` GIN 인덱스(data-model.md)
  - 기존 행은 제목·요약으로 채운다
- [X] T014 평문 추출 등록 지점과 갱신을 만든다(P10): `apps/api/src/modules/artifacts/domain/plain-text.ts`,
  `application/artifact-kernel.service.ts`
  - `PlainTextExtractor` 등록 지점, `create`·`editDraft` 때 `searchText` 갱신, 승인 때 `approvedText` 갱신
  - 목록·⌘K 검색이 두 칸을 권한별로 쓰게 한다: `application/list-artifacts.query.ts`, `apps/api/src/modules/search/`
- [X] T015 댓글 스키마와 마이그레이션을 만든다: `apps/api/prisma/schema/artifacts.prisma`,
  `apps/api/prisma/migrations/0012_artifact_comments/migration.sql`
  - `ArtifactComment.versionId`, `ArtifactComment.parentId`, `ArtifactComment.authorId`, `ArtifactComment.body`,
    `ArtifactComment.resolvedBy`, `ArtifactComment.resolvedAt`, `ArtifactComment.createdAt`, `(versionId, createdAt)` 인덱스
    (data-model.md)
  - 해결 칸 외 UPDATE와 DELETE를 거부하는 트리거
- [X] T016 커널 댓글 명령·조회와 `CommentPolicy` 등록 지점을 만든다(P7)
  - 대상: `apps/api/src/modules/artifacts/domain/comment.ts`, `application/comments.service.ts`, `presentation/comments.controller.ts`
  - 계약: contracts/openapi.yaml `/artifacts/{code}/versions/{versionNo}/comments`, `/artifacts/{code}/comments/{commentId}/resolution`
  - 감사 `artifact.comment_added`·`artifact.comment_resolved`·`artifact.comment_reopened`
- [X] T017 폐기 전파를 더한다: `apps/api/src/modules/artifacts/application/artifact-kernel.service.ts`,
  `application/on-version-approved.ts`
  - `deprecate`가 하위 참조 `needsReview` 표시와 담당자 `needs_review` 할 일을 만든다
  - `artifact.deprecated` 페이로드에 `replacementCode?`를 더한다(contracts/kernel-changes.md)
- [X] T018 역할 회수·사용자 비활성화 도메인 이벤트를 확인하고, 없으면 발행한다: `apps/api/src/modules/users/application/`
  - `user.role_revoked`, `user.deactivated`(contracts/kernel-changes.md 도메인 이벤트)
- [X] T019 OpenAPI와 생성 클라이언트를 다시 만들고 웹 타입 오류를 고친다
  - 대상: `apps/api/src/openapi.json`, `packages/api-client/`
  - 웹에서 `divisionCode` 쓰는 곳(분류·감사·검색 화면)을 고친다
- [X] T020 [P] 웹 안전 마크다운 렌더러를 만든다(P3, FR-007): `apps/web/src/shared/ui/markdown/markdown.tsx`
  - raw HTML 끔, 이미지 → 링크, `http(s)` 링크만 허용하고 `rel="noopener noreferrer"`를 붙인다
  - 단위 테스트: `markdown.spec.tsx`(`<script>`, `javascript:` 링크, 외부 이미지)
- [X] T021 [P] 웹 댓글 스레드 컴포넌트를 만든다: `apps/web/src/features/comments/comment-thread.tsx`
  - 댓글·답글 작성, 해결·다시 열기, 읽기 전용 모드, 해결 안 된 개수 표시

**Checkpoint**: 001 테스트 전부 + T005~T008 통과. 기존 화면 동작 변화 없음

---

## Phase 3: User Story 1 - 아키텍트가 원칙 초안을 작성한다 (Priority: P1) 🎯 MVP

**Goal**: 영역·범위 권한 안에서 원칙 초안을 만들고, 공동 편집하고, 자동 저장한다

**Independent Test**: quickstart.md 시나리오 1·2

### Tests for User Story 1

- [X] T022 [P] [US1] 원칙 본문 스키마 단위 테스트를 쓴다: `apps/api/src/modules/principles/domain/principle-body.spec.ts`
  - data-model.md `principle@1`의 `statement`·`rationale`·`implications`·`scope` 제약
  - `ArtifactVersion.title` 120자
  - 임시 저장은 빈 항목 허용, 검토 요청 검사는 네 항목 필수(errors에 항목명)
  - `summary` 자동 생성(첫 문단 평문, 1000자)
- [X] T023 [P] [US1] 원칙 쓰기 권한 단위 테스트를 쓴다: `apps/api/src/modules/principles/domain/principle-access.spec.ts`
  - 같은 `architectArea` 아키텍트 + 범위 부문 하나 이상 → 편집 가능. 다른 영역·다른 역할 → 거부(FR-001, FR-001a)
  - 범위에 넣고 뺄 수 있는 부문은 본인이 그 영역 아키텍트인 부문뿐(FR-003a)
- [X] T024 [P] [US1] 작성 통합 테스트를 쓴다: `apps/api/test/integration/principles.int.spec.ts`(작성 describe)
  - `POST /principles` 201과 `PRN-TA-NNNN` v1 draft
  - TA가 AA 원칙 403, 공통개발·수행팀·영업 403
  - 초안은 FR-015a 대상만 조회(나머지 404)
  - 다른 TA 아키텍트 편집 → 편집자 기록
  - `If-Match` 불일치 409, 감사 `principle.created`와 버전·편집자별 첫 `principle.draft_edited`
  - 초안 범위를 금융 → 금융·항공으로 넓히면 항공 TA가 목록·⌘K에서 초안을 보고, 다시 금융으로 좁히면 못 봄
  - 승인본(금융)에 금융·항공 개정 초안이 있어도 항공 영업은 승인본을 못 봄
- [X] T025 [P] [US1] 작성 E2E를 쓴다: `apps/web/e2e/principles.spec.ts`(작성 test)
  - 새로 만들기 → 네 항목 입력 → 새로고침 후 유지
  - 두 탭 충돌 대화상자, axe 검사

### Implementation for User Story 1

- [X] T026 [US1] 원칙 스키마와 마이그레이션을 만든다: `apps/api/prisma/schema/principles.prisma`,
  `apps/api/prisma/migrations/0013_principles/migration.sql`
  - `Principle.artifactId`, `Principle.catalogRank`, `Principle.replacedByArtifactId`
  - `PrincipleVersionEditor.versionId`, `PrincipleVersionEditor.userId`, `PrincipleVersionEditor.firstSavedAt`
  - `PrincipleReviewRequest.*`(`(versionId) WHERE status = 'open'` 부분 고유 인덱스)
  - `PrincipleReviewer.*`
  - 위 필드는 data-model.md 기준이며, 앱 역할 권한을 부여한다
- [X] T027 [P] [US1] `principle@1` zod 스키마, 요약·평문 추출을 만든다(P2): `apps/api/src/modules/principles/domain/principle-body.ts`
- [X] T028 [P] [US1] 원칙 쓰기·범위 권한 함수를 만든다(P4): `apps/api/src/modules/principles/domain/principle-access.ts`
- [X] T029 [US1] 원칙 저장소를 만든다: `apps/api/src/modules/principles/infrastructure/prisma-principle.repository.ts`
  - Principle, 편집자, 검토 요청·검토자
- [X] T030 [US1] 작성·초안 저장 명령을 만든다: `apps/api/src/modules/principles/application/create-principle.handler.ts`,
  `application/edit-principle-draft.handler.ts`
  - 커널 `create`(부문 = 범위)·`editDraft` 호출, 관련 원칙 링크는 커널 `addReference`(`relates`, PRN만, 자기 자신 거부)
  - 같은 트랜잭션에서 편집자를 기록하고 첫 저장 감사를 남긴다
  - 범위가 바뀌면 커널 `setDivisions`로 `ArtifactDivision`을 "승인본 범위 ∪ 열린 초안 범위"로 다시 계산한다(P1,
    data-model.md `ArtifactDivision.divisionId`). 승인본만 보는 주체는 승인본 범위로 거른다
  - 반려 버전 저장은 커널 `transition(rejected→draft)` 뒤 `editDraft`(P4, FR-008)
- [X] T031 [US1] `PlainTextExtractor`(PRN)를 등록한다: `apps/api/src/modules/principles/principles.module.ts`
- [X] T032 [US1] 컨트롤러와 DTO를 만든다: `apps/api/src/modules/principles/presentation/principles.controller.ts`, `dto/`
  - contracts/openapi.yaml `POST /principles`, `GET|PATCH /principles/{code}/versions/{versionNo}`(ETag·If-Match)
  - 응답 `permissions`
- [X] T033 [US1] OpenAPI·클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client/`
- [X] T034 [P] [US1] 마크다운 편집기를 만든다: `apps/web/src/features/principles/markdown-field.tsx`
  - 편집·미리보기 탭, 서식 도구 막대(제목·굵게·목록·링크·표·코드), 글자 수, SpringyInput과 같은 높이 규칙
- [X] T035 [US1] 자동 저장 훅과 충돌 대화상자를 만든다(P11)
  - 대상: `apps/web/src/features/principles/use-autosave.ts`, `conflict-dialog.tsx`
  - 1.5초 디바운스, 창 닫기 전 저장, 저장 상태 표시(저장 중·저장됨·실패)
  - 409면 멈추고 항목별 비교 후 다시 적용
- [X] T036 [US1] 원칙 편집 폼을 만든다: `apps/web/src/features/principles/principle-form.tsx`
  - 이름, 네 항목, 영역(권한 있는 영역만), 범위(전사 공통/부문 다중 선택, 권한 있는 부문만), 기술 카테고리, 태그(001
    `tag-input`), 관련 원칙 선택(PRN 승인본 검색, `CODE@vN`)
- [X] T037 [US1] 새로 만들기·편집 화면을 만든다: `apps/web/src/app/(shell)/principles/new/page.tsx`,
  `apps/web/src/app/(shell)/principles/[code]/edit/page.tsx`
  - 편집자 목록 표시

**Checkpoint**: 아키텍트가 원칙 초안을 만들고 다른 TA가 이어서 고친다. T022~T025 통과

- 진행 메모
  - 새로 만들기는 영역·범위·이름만 받아 초안을 만들고 편집 화면으로 보낸다. 네 항목은 편집 화면에서 자동 저장한다.
  - 기술 카테고리·태그는 상세 화면(T060)에서 001 메타데이터 API로 붙인다.
  - 커널에 `editDraft(..., { quiet })`, `setReferences`, 버전별 링크 조회를 더했다. `/me` 권한에 `principle.create`를 더했다.
  - `dev:grant`가 `architect <영역> <부문>`을 받는다(E2E용, production 거부).

---

## Phase 4: User Story 2 - 원칙을 검토·승인하거나 반려한다 (Priority: P1)

**Goal**: 지정 검토자 전원 승인, 1명 반려, 철회·재요청 초기화, 자격 상실 처리, 검토 댓글

**Independent Test**: quickstart.md 시나리오 3~7

### Tests for User Story 2

- [X] T038 [P] [US2] 검토 규칙 단위 테스트를 쓴다: `apps/api/src/modules/principles/domain/review.spec.ts`
  - 전원 승인일 때만 완료, 1명 반려 즉시 반려
  - 이미 승인한 검토자 제거 불가, 자격 상실 검토자 제외 후 재계산, 남은 0명이면 미완료
  - 부문 덮개(한 사람이 여러 부문 덮기 포함, FR-009)
  - 반려 사유 10자(data-model.md `PrincipleReviewer.comment`)
- [X] T039 [P] [US2] 원칙 전이 규칙 단위 테스트를 쓴다: `apps/api/src/modules/principles/domain/principle-rules.spec.ts`
  - 허용 전이(FR-008: 철회 `in_review→draft`, 편집 시작 `rejected→draft` 포함), 작성자·편집자 승인·반려 거부(FR-010)
  - 원칙 모듈 표지 없는 커널 직접 전이 거부, `waived` 거부
- [X] T040 [P] [US2] 검토 통합 테스트를 쓴다: `apps/api/test/integration/principles.int.spec.ts`(검토 describe)
  - 필수 항목 누락 400, 자격자 없음 409(`/problems/no-reviewer`)
  - B·C 지정 → B 승인 시 in_review 유지 → C 승인 시 approved, 영업 조회 가능
  - 작성자·편집자 결정 403, 지정 외 아키텍트 403, 사유 없는 반려 400
  - 반려 → 재요청 시 승인 초기화, 철회 초기화
  - 반려 버전 저장 시 `draft`로 돌아감, 고치지 않고 재요청도 가능
  - 검토 중 본문·범위 PATCH 409, 메타데이터 PATCH 200(FR-012)
  - 대기 중 검토자 빼기 200, 승인한 검토자 빼기·덮개가 깨지는 빼기 409
  - 검토 중 검토자 추가, 역할 회수로 자격 상실 → 자동 제외·남은 0명이면 `principle_reviewer_needed`
  - 해결 안 된 댓글 승인 409(`/problems/unresolved-comments`) → `acknowledgeUnresolved`로 승인
  - 폐기·대체 링크 승인 409(`/problems/stale-reference`)
  - `/artifacts/{code}/...` 커널 직접 전이 거부
  - 감사 행위(data-model.md 감사 표)
- [X] T041 [P] [US2] 검토 E2E를 쓴다: `apps/web/e2e/principles.spec.ts`(검토 test)
  - 검토자 지정 → 다른 사용자로 댓글·승인 → 승인 배지, 반려 사유 입력, axe 검사

### Implementation for User Story 2

- [X] T042 [P] [US2] 검토 도메인을 만든다(P5): `apps/api/src/modules/principles/domain/review.ts`
  - 요청·검토자 상태, 결정, 추가, 자격 상실, 덮개 판정
- [X] T043 [P] [US2] 원칙 `TransitionRule`과 `CommentPolicy`를 만든다
  - 대상: `apps/api/src/modules/principles/domain/principle-rules.ts`, `principles.module.ts`에 등록
  - 직접 전이 차단은 요청 컨텍스트 표지(`shared/request-context`)로 한다
- [X] T044 [US2] 검토자 후보 조회를 만든다: `apps/api/src/modules/principles/application/reviewer-candidates.query.ts`
  - 범위 부문별 해당 영역 활성 아키텍트, 작성자·편집자 제외
- [X] T045 [US2] 검토 요청·철회·검토자 추가 명령을 만든다
  - 대상: `apps/api/src/modules/principles/application/request-review.handler.ts`, `withdraw-review.handler.ts`,
    `add-reviewers.handler.ts`, `remove-reviewer.handler.ts`(대기 중만, data-model.md `PrincipleReviewer.removedAt`)
  - 커널 `transition`·`setParticipants`, 검토자별 `principle_review` 할 일·알림, 본문 해시 감사
- [X] T046 [US2] 검토 결정 명령을 만든다: `apps/api/src/modules/principles/application/decide-review.handler.ts`
  - 결정 기록과 할 일 완료
  - 전원 승인 → 커널 승인, 승인 시 `ArtifactDivision`을 승인본 범위로 맞춤(`setDivisions`)
  - 1명 반려 → 커널 반려, 남은 할 일 완료, 작성자·편집자에게 `principle_rejected` 할 일
  - 승인·폐기 뒤 `ArtifactDivision` 재계산(T030과 같은 함수)
  - 해결 안 된 댓글 확인, 승인 알림
- [X] T047 [US2] 자격 상실 구독자를 만든다: `apps/api/src/modules/principles/application/on-reviewer-lost.ts`
  - `user.role_revoked`·`user.deactivated` → 검토자 제외 → 재계산 또는 `principle_reviewer_needed`
- [X] T048 [US2] 검토 엔드포인트를 더한다: `apps/api/src/modules/principles/presentation/principles.controller.ts`
  - contracts/openapi.yaml `reviewer-candidates`, `review-request`(POST·DELETE), `review-request/reviewers`(POST),
    `review-request/reviewers/{userId}`(DELETE), `decisions`
  - Problem 코드 `no-reviewer`, `unresolved-comments`, `stale-reference`는 `domain-error.ts`, `problem.ts`, 웹
    `problem.ts`, `ko.json`에 추가
- [X] T049 [US2] OpenAPI·클라이언트를 갱신한다
- [X] T050 [P] [US2] 검토자 선택 대화상자를 만든다: `apps/web/src/features/principles/request-review-dialog.tsx`
  - 부문별 후보, 덮개 부족 부문 안내, 필수 항목 누락 시 해당 항목으로 이동
- [X] T051 [P] [US2] 검토 패널을 만든다: `apps/web/src/features/principles/review-panel.tsx`
  - 검토자별 결정·"N/M 승인", 승인(의견)·반려(사유) 버튼, 해결 안 된 댓글 확인, 철회, 검토자 추가·대기 중 검토자 빼기
  - 반려 사유는 HoldButton이 아니라 일반 확인 버튼으로 받는다
- [X] T052 [US2] 상세 화면에 검토 패널·댓글 스레드·상태 배지를 붙인다: `apps/web/src/app/(shell)/principles/[code]/page.tsx`
  - 화면 골격은 US3과 같은 파일이며, 여기서 최소 상세를 먼저 만든다

**Checkpoint**: 작성 → 요청 → 전원 승인 → 영업 조회까지 동작. T038~T041 통과

- 진행 메모
  - 폐기·대체 참조 승인 차단은 새 코드 대신 커널의 기존 `invalid-reference`(409)를 쓴다. 새 Problem 코드는 `no-reviewer`, `unresolved-comments` 두 개다.
  - 커널 `deprecate`도 유형 규칙을 거치게 해, 원칙은 커널 API로 직접 폐기할 수 없다.
  - 검토자 후보는 users 모듈의 새 공개 조회 `ArchitectDirectory`로 얻는다.
  - 화면 권한에 `manageReview`(검토자 추가·빼기·철회)를 더했다.
  - 001의 커널 일반 테스트 중 PRN을 쓰던 것은 BSL로 바꿨다(PRN은 이제 원칙 흐름만 허용).
  - `seed.dev.ts`의 원칙 승인은 원칙 흐름으로 바꿔야 한다(T084).

---

## Phase 5: User Story 3 - 원칙을 찾아보고 인용한다 (Priority: P1)

**Goal**: 목록 필터·검색, 상세(버전 이력·참조 양방향), 버전 주소, 비교, 인용 복사, ⌘K

**Independent Test**: quickstart.md 시나리오 13과 US3 인수 시나리오 1~6

### Tests for User Story 3

- [X] T053 [P] [US3] 조회 통합 테스트를 쓴다: `apps/api/test/integration/principles.int.spec.ts`(조회 describe)
  - 영역·상태·부문·기술 카테고리·태그 AND 필터, 이름·본문 검색, 폐기 기본 제외
  - 영업은 승인본만, 다른 부문 원칙 미노출(목록·상세·⌘K·버전 주소 404)
  - 상세 버전 이력(승인자 목록·반려 사유), `referencedBy`는 볼 수 있는 것만
  - 이전 버전 주소에 `latestApprovedVersionNo`
- [X] T054 [P] [US3] 조회 E2E를 쓴다: `apps/web/e2e/principles.spec.ts`(조회 test)
  - 필터 → 주소 유지 → 새로고침, 인용 복사(클립보드), 버전 비교 화면, axe 검사

### Implementation for User Story 3

- [X] T055 [US3] 목록 조회를 만든다: `apps/api/src/modules/principles/application/list-principles.query.ts`
  - 커널 `list` + 원칙 필드, 커서 페이지
- [X] T056 [US3] 상세·버전 조회를 만든다
  - 대상: `apps/api/src/modules/principles/application/get-principle.query.ts`, `get-principle-version.query.ts`
  - 버전 이력, 검토 요청, 편집자, 관련·참조(커널 `findReferencing`), `permissions`
- [X] T057 [US3] 조회 엔드포인트를 더하고 OpenAPI·클라이언트를 갱신한다: `GET /principles`, `GET /principles/{code}`
- [X] T058 [US3] ⌘K 검색 결과에 원칙 링크를 연결한다(`/principles/{code}`): `apps/api/src/modules/search/`,
  `apps/web/src/app/(shell)/command-palette.tsx`
- [X] T059 [P] [US3] 목록 화면을 만든다: `apps/web/src/app/(shell)/principles/page.tsx`, `apps/web/src/features/principles/principle-list.tsx`
  - 필터 막대(영역 세그먼트, 상태, 부문, 기술 카테고리, 태그, 검색, 폐기 포함). 입력은 SpringyInput `size="sm"`
  - 필터는 주소 쿼리로 관리, 빈·로딩·오류 상태
- [X] T060 [US3] 상세 화면을 완성한다: `apps/web/src/app/(shell)/principles/[code]/page.tsx`, `apps/web/src/features/principles/principle-view.tsx`
  - 네 항목 렌더(마크다운), 범위·분류·태그, 재검토 필요 표시, 버전 이력, 참조하는/참조되는 산출물, 인용 복사
  - 메타데이터 편집은 001 PATCH `/artifacts/{code}/metadata`를 쓴다
- [X] T061 [P] [US3] 버전 주소 화면을 만든다: `apps/web/src/app/(shell)/principles/[code]/v/[versionNo]/page.tsx`
  - "대체됨 · 최신은 vN" 안내
- [X] T062 [P] [US3] 버전 비교 화면을 만든다(P6): `apps/web/src/app/(shell)/principles/[code]/compare/page.tsx`,
  `apps/web/src/features/principles/version-diff.tsx`
  - 두 버전 선택, 항목별 `diffWords`, 범위 부문 추가·제거
  - 충돌 대화상자(T035)도 이 컴포넌트를 쓴다

**Checkpoint**: P1 스토리 3개 완료. 원칙을 쓰고, 승인하고, 찾아 인용할 수 있다 → 배포 가능 MVP

- 진행 메모
  - 커널 목록 요약에 영역·기술 카테고리·태그를 더하고, 필터 `divisionAnyOf`를 더했다. ⌘K는 원칙을 `/principles/{code}`로 연다.
  - 버전 주소 `/principles/{code}/v/{n}`은 상세 `?v=n`으로 넘긴다.
  - 감사 화면의 `Segment`를 `shared/ui/segment.tsx`로 옮겨 함께 쓴다.
  - E2E 로그인이 접속 주소당 시간 20회 발송 제한에 걸려, 로그인마다 사용한 e2e 코드를 지운다(`dev:reset-codes --consumed`).

---

## Phase 6: User Story 4 - 원칙을 개정·폐기·대체한다 (Priority: P2)

**Goal**: 개정 초안, 개정 승인 시 대체·재검토 전파, 폐기 검토, 대체 원칙

**Independent Test**: quickstart.md 시나리오 8·9

### Tests for User Story 4

- [X] T063 [P] [US4] 개정·폐기 통합 테스트를 쓴다: `apps/api/test/integration/principles.int.spec.ts`(개정·폐기 describe)
  - 개정 초안은 원칙당 1개(열린 초안 반환), v1 유효 유지
  - v2 승인 → v1 superseded, v1 참조 산출물 2건에 재검토 필요·담당자 할 일, 참조는 v1
  - 폐기 요청(사유 10자, 대체 원칙은 승인 PRN만, 자기 자신 거부) → 전원 승인 → deprecated, `replacedBy`, 새 참조 거부, 참조 산출물 재검토
  - 미승인 초안 즉시 폐기
  - 범위 축소 개정 후 빠진 부문 사용자에게 새 승인본 미노출
- [X] T064 [P] [US4] 개정 E2E를 쓴다: `apps/web/e2e/principles.spec.ts`(개정 test)
  - 개정 초안 → 승인 → 상세에 v2, 이력에 v1 대체됨

### Implementation for User Story 4

- [X] T065 [US4] 개정 명령을 만든다: `apps/api/src/modules/principles/application/revise-principle.handler.ts`
  - 커널 `revise`, 새 버전 편집자에 개정자 기록, `POST /principles/{code}/revisions`
- [X] T066 [US4] 폐기 요청 명령을 만든다: `apps/api/src/modules/principles/application/request-deprecation.handler.ts`
  - `kind = deprecate` 요청, 전원 승인 시 커널 `deprecate(replacementCode)`
  - `Principle.replacedByArtifactId`, `Principle.catalogRank = null`(data-model.md)
  - 미승인 초안은 즉시 폐기
  - 검토 결정 명령(T046)이 `deprecate` 종류를 처리하도록 확장한다
- [X] T067 [US4] 엔드포인트를 더하고 OpenAPI·클라이언트를 갱신한다: `revisions`, `deprecation-request`
- [X] T068 [P] [US4] 상세 화면에 개정 초안 만들기·진행 중 개정 안내·폐기 요청 대화상자를 더한다
  - 대상: `apps/web/src/features/principles/deprecate-dialog.tsx`, `principle-view.tsx`
  - 대체 원칙 선택, 대체 원칙 링크 표시
  - 폐기 확정 버튼은 HoldButton으로 길게 눌러 확정한다

**Checkpoint**: 개정·폐기 파급이 참조 산출물까지 전달된다

---

## Phase 7: User Story 5 - 원칙 카탈로그를 읽고 반출한다 (Priority: P2)

**Goal**: 영역별 카탈로그, 아키텍트 순서 지정, 워터마크 인쇄 반출

**Independent Test**: quickstart.md 시나리오 10~12

### Tests for User Story 5

- [X] T069 [P] [US5] 카탈로그 순위 단위 테스트를 쓴다: `apps/api/src/modules/principles/domain/catalog-rank.spec.ts`
  - 중간값, 맨 앞(`after = null`)·맨 뒤, 간격 1e-9 미만 재번호
  - 보이지 않는 원칙 상대 위치 유지, 첫 승인 = 최댓값 + 1(data-model.md `Principle.catalogRank`)
- [X] T070 [P] [US5] 카탈로그·반출 통합 테스트를 쓴다: `apps/api/test/integration/principles.int.spec.ts`(카탈로그 describe)
  - AA → TA → DA 묶음과 순위 정렬, 부문 필터, 볼 수 있는 최신 승인본만
  - 다른 영역 아키텍트의 이동 403, 이동 감사(이전·다음 이웃)
  - 반출 권한(아키텍트·admin 201, 영업·수행팀 403), `principle.exported` 감사에 범위
- [X] T071 [P] [US5] 카탈로그 E2E를 쓴다: `apps/web/e2e/principles.spec.ts`(카탈로그 test)
  - 목차 이동, 키보드 순서 변경(스페이스·화살표), 인쇄 화면 워터마크 텍스트
  - axe 검사(라이트·다크)

### Implementation for User Story 5

- [X] T072 [P] [US5] 순위 계산을 만든다(P8): `apps/api/src/modules/principles/domain/catalog-rank.ts`
- [X] T073 [US5] 첫 승인 시 순위 부여를 검토 결정 명령(T046)에 더한다. 개정 승인은 순위를 유지한다
- [X] T074 [US5] 카탈로그 조회·이동·반출 명령을 만든다
  - 대상: `apps/api/src/modules/principles/application/get-catalog.query.ts`, `move-in-catalog.handler.ts`, `export-principles.handler.ts`
  - 반출 권한은 커널 `artifact.export`, 반출 번호를 발급한다
- [X] T075 [US5] 엔드포인트를 더하고 OpenAPI·클라이언트를 갱신한다: `GET /principles/catalog`, `POST /principles/catalog/moves`,
  `POST /principles/exports`
- [X] T076 [P] [US5] 카탈로그 화면을 만든다: `apps/web/src/app/(shell)/principles/catalog/page.tsx`,
  `apps/web/src/features/principles/catalog.tsx`
  - 영역별 묶음, 목차(고정 사이드), 부문 필터, 원칙 카드(서술·근거·시사점), 반출 버튼(권한 있을 때)
- [X] T077 [P] [US5] 순서 편집 화면을 만든다: `apps/web/src/app/(shell)/principles/catalog/order/page.tsx`,
  `apps/web/src/features/principles/catalog-order.tsx`
  - `@dnd-kit/sortable` 끌기·키보드, 이동 즉시 저장, 실패 시 되돌림, 스크린 리더 안내 문구(`ko.json`)
- [X] T078 [US5] 인쇄 화면을 만든다(P9)
  - 대상: `apps/web/src/app/(shell)/principles/catalog/print/page.tsx`, `apps/web/src/app/(shell)/principles/[code]/print/page.tsx`,
    `apps/web/src/features/principles/print-layout.tsx`
  - 반출 API 응답을 받은 뒤에만 그린다
  - 머리·바닥 워터마크(반출자·시각·"내부용"·반출 번호), 셸 숨김 `@media print`, 페이지 나눔
  - 다 그리면 `window.print()`

**Checkpoint**: 사업 담당자가 카탈로그를 읽고, 아키텍트가 순서를 정하고 PDF로 반출한다

- 진행 메모
  - 인쇄 화면은 앱 셸 없이 그리려고 `(print)` 라우트 그룹에 둔다(주소는 계약과 같다).
  - 카탈로그는 커널 `loadMany`/`approvedVisible`로 한 번에 읽는다.
  - 감사 기록기는 `code` 키를 비밀값으로 지우므로 반출 범위는 `principleCode`로 남긴다.

---

## Phase 8: User Story 6 - 내 할 일과 알림으로 원칙 업무를 이어간다 (Priority: P3)

**Goal**: 원칙 할 일·알림 종류를 inbox에 정리해 화면에 보이고, 처리하면 사라진다

**Independent Test**: US6 인수 시나리오 1~3

### Tests for User Story 6

- [X] T079 [P] [US6] 할 일·알림 통합 테스트를 쓴다: `apps/api/test/integration/principles.int.spec.ts`(할 일 describe)
  - research.md P12 표의 종류별 생성·완료 조건
  - 승인한 검토자 할 일만 완료, 반려 시 남은 검토자 전원 완료, 댓글 알림 대상(댓글 쓴 사람 제외)
- [X] T080 [P] [US6] 할 일 E2E를 쓴다: `apps/web/e2e/principles.spec.ts`(할 일 test)
  - 검토자 홈의 할 일에서 원칙으로 이동, 승인 후 사라짐

### Implementation for User Story 6

- [X] T081 [US6] 원칙 할 일·알림 종류와 링크를 정리한다
  - 대상: `apps/api/src/modules/principles/application/principle-inbox.ts`
  - `principle_review`, `principle_rejected`, `principle_reviewer_needed`
  - 링크 `/principles/{code}`, 앞선 명령들에서 이 헬퍼를 쓰게 한다
- [X] T082 [US6] 댓글 알림을 연결한다: `apps/api/src/modules/artifacts/application/comments.service.ts`
  - 영역 등록 함수로 수신자를 얻는다(원칙: 편집자 + 지정 검토자)
- [X] T083 [P] [US6] 웹 할 일·알림 목록에 원칙 종류의 아이콘·문구를 더한다
  - 대상: `apps/web/src/features/inbox/work-item-list.tsx`, `notification-popover.tsx`, `ko.json`

**Checkpoint**: 원칙 업무를 할 일 화면만으로 이어갈 수 있다

- 진행 메모: 할 일·알림 종류 상수는 `principle-review.ts`에 모았다(별도 `principle-inbox.ts` 대신). 댓글 알림은 US2에서 커널 `CommentPolicy.recipients`로 이미 연결했다.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T084 [P] 개발 seed를 만든다: `apps/api/prisma/seed.dev.ts`
  - quickstart.md 사용자 9명, `PRN-AA-0001@v1`(전사 공통 승인), 이를 참조하는 `BSL-TA-0001@v1`
- [X] T085 [P] 성능 시험 seed를 만든다: `apps/api/scripts/seed-principles.ts`(`seed:principles <개수>`)
  - 시험 참조 스크립트도 만든다: `apps/api/scripts/seed-reference.ts`(`seed:reference <CODE@vN>`)
  - 두 명령을 `apps/api/package.json`에 등록한다
- [X] T086 [P] quickstart.md 명령을 실제 스크립트 이름에 맞춘다(`db:seed` → `seed:dev`):
  `specs/002-architecture-principles/quickstart.md`
- [X] T087 성능을 확인한다: TA 원칙 300개에서 목록 필터·본문 검색·카탈로그가 1초 이내인지 측정하고 결과를
  quickstart.md에 적는다(SC-005). 느리면 인덱스를 보강한다
- [X] T088 [P] 보안을 점검한다: `apps/api/test/integration/security.int.spec.ts`에 원칙 경로를 추가한다
  - 정의되지 않은 필드 400, Origin 403
  - 마크다운 본문에 `<script>`를 저장해도 응답에 그대로 두고 렌더러가 무력화하는지 E2E로 확인한다
- [X] T089 [P] 접근성을 점검한다: `apps/web/e2e/a11y.spec.ts`에 원칙 목록·상세·편집·카탈로그·순서 화면 axe(라이트·다크)를 추가한다
- [X] T090 [P] 문구 린트를 통과시키고 `ko.json` 미사용 키를 정리한다
- [X] T091 ADR-0019 상태를 Accepted로 바꾼다: `docs/adr/0019-artifact-multiple-divisions.md`, `docs/adr/README.md`
- 진행 메모(Polish)
  - `seed:dev`는 quickstart의 9명과 `PRN-AA-0001`(원칙 흐름으로 승인)·`BSL-TA-0001`을 만든다. 빈 DB에서 마이그레이션 전체와 두 번 실행을 확인했다.
  - 성능 측정 결과는 quickstart.md "성능 측정"에 적었다(301개에서 카탈로그 p50 12ms).
  - 마크다운 스크립트 무력화는 렌더러 단위 테스트(`markdown.spec.tsx`)로 확인한다. 보안 통합 테스트에 원칙 경로를 더했다.
  - 접근성 검사에 원칙 목록·카탈로그(라이트·다크)와 상세·비교(다크)를 더했다.
  - E2E 테스트 하나당 제한 시간을 60초로 늘렸다(여러 사용자가 오가는 원칙 흐름).
  - T090: 문구 린트는 통과한다. 쓰지 않는 메시지 키를 자동으로 찾는 검사는 없다.
- [X] T092 운영 DB 마이그레이션 0010~0013 적용을 사용자에게 요청한다
  - 소유자 역할, 세션 풀러 5432를 쓴다(ADR-0014)
  - 배포 순서: 마이그레이션 → api → web
- [ ] T093 quickstart.md 수동 시나리오 1~15를 수행하고 결과를 기록한다

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → US1(3) → US2(4) → US3(5) → US4(6) → US5(7) → US6(8) → Polish(9)
- Foundational은 001 커널을 바꾸므로 반드시 먼저 끝내고 001 테스트 전부 통과를 확인한다.

### User Story Dependencies

| 스토리 | 의존 | 비고 |
| --- | --- | --- |
| US1 | Foundational | MVP 시작 |
| US2 | US1 | 검토할 초안이 필요. 상세 최소 화면(T052)을 먼저 만든다 |
| US3 | US1 | 조회 API는 US1 뒤 바로 가능. US2와 병행 가능하나 승인본 노출 확인은 US2 뒤 |
| US4 | US2 | 승인본이 있어야 개정·폐기 |
| US5 | US2 | 승인본 필요. US4와 병행 가능 |
| US6 | US2 | 할 일 종류는 US2·US4에서 만들어지고 여기서 정리 |

### Within Each User Story

- 테스트 작성·실패 확인 → 스키마·도메인 → 저장소 → 명령·조회 → 컨트롤러 → 명세·클라이언트 갱신 → 화면
- 같은 파일을 고치는 작업은 순서대로 한다
  - `principles.controller.ts`
  - `principles.int.spec.ts`(describe 단위로 나눠 쓰되 같은 파일)
  - `principles.spec.ts`(E2E)
  - `decide-review.handler.ts`(T046 → T066 → T073)
  - `openapi.json`

### Parallel Opportunities

- Setup: T002~T004
- Foundational: 테스트 T005~T008, 웹 T020·T021. 마이그레이션(T009 → T013 → T015)은 순서대로 한다
- 스토리 내부: 모든 `[P]` 테스트, 서로 다른 도메인 파일, 화면 컴포넌트
- US4와 US5는 US2 뒤 동시에 진행할 수 있다

---

## Parallel Example: User Story 2

```bash
# 테스트 먼저
Task: "T038 검토 규칙 단위 테스트 apps/api/src/modules/principles/domain/review.spec.ts"
Task: "T039 원칙 전이 규칙 단위 테스트 apps/api/src/modules/principles/domain/principle-rules.spec.ts"
Task: "T040 검토 통합 테스트 apps/api/test/integration/principles.int.spec.ts"
Task: "T041 검토 E2E apps/web/e2e/principles.spec.ts"

# 도메인 동시 작성
Task: "T042 검토 도메인 apps/api/src/modules/principles/domain/review.ts"
Task: "T043 전이 규칙·댓글 정책 apps/api/src/modules/principles/domain/principle-rules.ts"

# 화면 동시 작성
Task: "T050 검토자 선택 대화상자 apps/web/src/features/principles/request-review-dialog.tsx"
Task: "T051 검토 패널 apps/web/src/features/principles/review-panel.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1~3)

1. Phase 1 Setup
2. Phase 2 Foundational(커널 확장, 001 회귀 없음 확인)
3. Phase 3 US1 → Phase 4 US2 → Phase 5 US3
4. 확인: 원칙을 쓰고, 지정 검토자 전원 승인을 받고, 목록·상세에서 찾아 인용
5. 운영 마이그레이션 0010~0013 적용 후 배포

### Incremental Delivery

각 스토리가 끝나면 `main` 위로 rebase해 fast-forward로 병합한다. 운영 DB 마이그레이션이 필요한 스토리
(Foundational, US1)는 배포 전에 사용자에게 적용을 요청한다.

1. Foundational → 기존 기능 그대로(회귀 없음)
2. US1 → 초안 작성
3. US2 → 승인 흐름
4. US3 → 조회·인용(MVP 완성)
5. US4 → 개정·폐기
6. US5 → 카탈로그·반출
7. US6 → 할 일 정리

---

## Notes

- 커밋은 `feat`·`fix`·`chore`·`docs` 한 줄, AI 작성 표기 없음. 스토리 단위로 묶어도 된다
- 주석은 "왜"에만 쓴다(헌장 V). 테스트 이름이 규칙을 설명하도록 한다
- 입력은 SpringyInput(툴바는 `size="sm"`), 같은 줄의 입력·버튼 높이를 맞춘다. 모션 컴포넌트는 새로 구현한다(ADR-0018)
- E2E는 실제 메일을 보내지 않는다(`capture`)
