---
description: "아키텍처 기준선 관리 구현 작업 목록"
---

# Tasks: 아키텍처 기준선 관리 (Architecture Baselines)

**Input**: `specs/003-architecture-baselines/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 도메인 규칙: 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패 포함)
- 기준선 검토 워크플로: E2E + axe(라이트·다크). E2E는 실제 메일을 보내지 않는다(capture)
- 002 원칙 단위·통합·E2E는 회귀로 계속 통과해야 한다

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별 phase로 나눈다. 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다.
근거는 `research.md`의 B 번호로 적는다.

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

**Purpose**: 모듈 골격과 진입점

- [X] T001 [P] 기준선 모듈 골격을 만든다: `apps/api/src/modules/baselines/{domain,application,infrastructure,presentation}/`,
  `baselines.module.ts`, `index.ts`. `apps/api/src/app.module.ts`에 등록한다
- [X] T002 [P] 검토 공통 모듈 골격을 만든다: `apps/api/src/modules/reviews/{domain,application,infrastructure}/`,
  `reviews.module.ts`, `index.ts`(ADR-0020). `apps/api/src/app.module.ts`에 등록한다
- [X] T003 [P] 웹 기준선 기능 폴더와 문구 네임스페이스를 만든다: `apps/web/src/features/baselines/`,
  `apps/web/src/messages/ko.json`의 `baselines`·`technologies` 네임스페이스(채택 수준 5종 이름·설명 포함)
- [X] T004 [P] 사이드바에 "기준선" 그룹(기준선 목록·기술 기준표)을 더하고, 기준선 작성 권한이 있으면 사이드바 동작 버튼에
  "새 기준선"을 연다: `apps/web/src/app/(shell)/nav-items.ts`, `apps/web/src/app/(shell)/nav-icons.ts`,
  `apps/web/src/app/(shell)/layout.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 검토 공통화(ADR-0020), 커널 확장, 기술 목록, 기존 BSL 변환. 모든 스토리가 이 위에서 동작한다

**⚠️ CRITICAL**: 이 phase가 끝나기 전에는 스토리 작업을 시작하지 않는다. 끝나면 002 테스트 전부 통과를 확인한다

### Tests for Foundational

- [X] T005 [P] 검토 도메인 단위 테스트를 공통 모듈로 옮기고 프로필 경계 케이스를 더한다:
  `apps/api/src/modules/reviews/domain/review.spec.ts`(002 `principles/domain/review.spec.ts` 이동, 내용 유지)
- [X] T006 [P] 기술 이름 정규화·중복 판정 단위 테스트를 쓴다: `apps/api/src/modules/taxonomy/domain/technology.spec.ts`
  - data-model.md `Technology.normalizedName`(소문자·공백·하이픈·점 제거), `Technology.normalizedAliases`(다른 기술 이름·별칭과
    겹침 금지), `Technology.aliases`(최대 10개·각 60자), `Technology.mergedIntoId`(체인 없음, 자기 자신 금지)
- [X] T007 [P] 커널 확장 통합 테스트를 쓴다: `apps/api/test/integration/artifacts-kernel-ext.int.spec.ts`(describe 추가)
  - 관계 `extends` 참조 저장과 상류 개정 승인 시 하위 `needsReview` 전파
  - 댓글 `anchor` 저장·조회, 답글이 상위 `anchor`를 따름(data-model.md `ArtifactComment.anchor`)
  - `flagNeedsReview` 멱등, 일반 `POST /artifacts`로 BSL 생성 거부
- [X] T008 [P] 기술 목록 통합 테스트를 쓴다: `apps/api/test/integration/technologies.int.spec.ts`
  - 아키텍트 등록 성공, 영업 403, 이름·별칭 중복 409(`existing` 포함)
  - 관리자만 수정·사용 중지·병합(아키텍트 403), 병합 후 검색이 남는 기술을 돌려줌, 병합 감사 기록

### Implementation for Foundational

- [X] T009 검토 테이블 이름 변경 마이그레이션을 만든다: `apps/api/prisma/migrations/0014_review_workflow/migration.sql`,
  `apps/api/prisma/schema/reviews.prisma`(신규), `apps/api/prisma/schema/principles.prisma`(Principle만 남김)
  - data-model.md "검토 공통 모듈" 표대로 `ALTER TABLE … RENAME`, enum 이름 변경, 부분 고유 인덱스·FK·인덱스 이름 정리
  - 데이터 손실 없음을 마이그레이션 후 행 수 비교로 확인한다
- [X] T010 검토 도메인과 응용 서비스를 공통 모듈로 옮긴다: `apps/api/src/modules/reviews/domain/review.ts`,
  `apps/api/src/modules/reviews/application/review-workflow.ts`, `apps/api/src/modules/reviews/application/review-profile.ts`,
  `apps/api/src/modules/reviews/application/area-context.ts`(002 `insidePrinciples` → `insideArea(type)`),
  `apps/api/src/modules/reviews/application/on-reviewer-lost.ts`(자격 상실 구독 한 번),
  `apps/api/src/modules/reviews/infrastructure/prisma-review.repository.ts`
  - contracts/kernel-changes.md `ReviewWorkflow` 명령·`ReviewProfile` 항목을 그대로 구현한다(B1)
- [X] T011 원칙 모듈을 공통 검토 모듈 호출로 바꾸고 `PrincipleReviewProfile`을 등록한다:
  `apps/api/src/modules/principles/application/principle-review.ts`, `apps/api/src/modules/principles/application/principle-writer.ts`,
  `apps/api/src/modules/principles/domain/principle-rules.ts`, `apps/api/src/modules/principles/domain/principle-context.ts`(삭제),
  `apps/api/src/modules/principles/infrastructure/prisma-principle.repository.ts`
  - 원칙 API·응답·할 일 종류 문자열(`principle_review` 등)은 그대로 둔다. `pnpm --filter api test`·`test:int`의 원칙 테스트 통과 확인
- [X] T012 커널에 `extends`·댓글 `anchor`·`flagNeedsReview`를 더한다:
  `apps/api/prisma/migrations/0015_kernel_extends_anchor/migration.sql`, `apps/api/prisma/schema/artifacts.prisma`,
  `apps/api/src/modules/artifacts/application/artifact-kernel.service.ts`, `apps/api/src/modules/artifacts/application/comments.service.ts`,
  `apps/api/src/modules/artifacts/domain/comment.ts`, `apps/api/src/modules/artifacts/presentation/dto/comment.dto.ts`
  - data-model.md `ReferenceRelation`(`extends` 추가), `ArtifactComment.anchor`, 커널 명령 `flagNeedsReview`
- [X] T013 커널 일반 생성·전이 API에서 BSL을 막는다(PRN과 같음): `apps/api/src/modules/artifacts/presentation/artifacts.controller.ts`,
  `apps/api/src/modules/artifacts/application/artifact-kernel.service.ts`(B14)
  - 같은 작업에서 BSL을 커널로 직접 만들던 곳의 시험 유형을 ADR로 바꾼다: `apps/api/test/integration/artifacts.int.spec.ts`,
    `apps/api/test/integration/artifacts-kernel-ext.int.spec.ts`, `apps/api/test/integration/search.int.spec.ts`,
    `apps/api/test/integration/taxonomy.int.spec.ts`, `apps/api/scripts/seed-reference.ts`. 정책 단위 테스트
    (`apps/api/src/shared/authz/policy.spec.ts`)의 BSL 판정 케이스는 권한 규칙이라 그대로 둔다
  - `apps/api/prisma/seed.dev.ts`의 BSL 생성은 임시로 제거하고 T078에서 기준선 모듈로 다시 만든다. 커널 통합 테스트·seed:dev가
    이 작업 직후에도 통과해야 한다
  - 진행: 일반 HTTP API에는 산출물 생성 경로가 없어 막을 것이 없다. 대신 BSL 전이 규칙이 `bodySchema = baseline@1`인 실제 기준선에만
    적용되도록 커널 `TransitionContext`에 `bodySchema`를 더했다. 그래서 BSL을 일반 시험 유형으로 쓰는 커널 통합 테스트는 바꾸지 않는다
- [X] T014 [P] 기술 목록 스키마와 도메인을 만든다: `apps/api/prisma/migrations/0016_technology/migration.sql`(trigram 인덱스 포함),
  `apps/api/prisma/schema/taxonomy.prisma`, `apps/api/src/modules/taxonomy/domain/technology.ts`
  - data-model.md `Technology.name`, `Technology.normalizedName`, `Technology.aliases`, `Technology.normalizedAliases`,
    `Technology.defaultCategoryId`(기술 카테고리 용어만), `Technology.active`, `Technology.mergedIntoId`
- [X] T015 기술 목록 서비스·컨트롤러를 만든다: `apps/api/src/modules/taxonomy/application/technology.service.ts`,
  `apps/api/src/modules/taxonomy/presentation/technology.controller.ts`, `apps/api/src/modules/taxonomy/presentation/dto/technology.dto.ts`,
  `apps/api/src/shared/authz/actions.ts`, `apps/api/src/shared/authz/policy.ts`
  - contracts/openapi.yaml `/technologies`·`/technologies/{id}`·`/technologies/{id}/merge`, 권한 `technology.create`·`technology.manage`
  - `resolve(id)` 공개 함수(B4), 감사 `technology.created`·`technology.updated`·`technology.merged`
- [X] T016 [P] 기술 seed 약 60건(카테고리별)을 더한다: `apps/api/prisma/seed.ts`, `apps/api/prisma/seed-data/technologies.ts`
- [X] T017 웹 편집·검토 공용 컴포넌트를 옮긴다: `apps/web/src/features/review-editor/`(use-autosave, conflict-dialog,
  markdown-field, request-review-dialog, request-review-button, review-panel, lifecycle-actions)를 원칙 전용 타입 대신
  `{ type, code, versionNo }`로 일반화하고 `apps/web/src/features/principles/`가 쓰게 바꾼다. 원칙 E2E 통과 확인
- [X] T018 OpenAPI 명세와 생성 클라이언트를 갱신한다: `apps/api/src/openapi.json`(`pnpm --filter api openapi`),
  `packages/api-client`(`pnpm --filter @tig/api-client generate`)

**Checkpoint**: 002 원칙 단위·통합·E2E 전부 통과, 기술 목록 API 동작

---

## Phase 3: User Story 1 - 아키텍트가 기준선 초안을 작성한다 (Priority: P1) 🎯 MVP

**Goal**: 근거 원칙·기반 기준선·기준 항목으로 기준선 초안을 쓰고 자동 저장한다

**Independent Test**: 금융 TA 아키텍트로 초안을 만들고 항목 3개(그중 하나는 새 기술 즉시 등록)를 넣은 뒤 다시 열어 항목·번호·
근거·기반이 그대로인지 확인한다

### Tests for User Story 1

- [X] T019 [P] [US1] 버전 범위 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/version-range.spec.ts`
  - data-model.md `Item.minVersion`·`Item.maxVersion`(형식, 최소 ≤ 최대), `BaselineItem.minKey`·`BaselineItem.maxKey` 계산
  - 표시 문자열("17 이상", "8 이하", "3.2 ~ 3.9", "모든 버전"), "3.x" → 최대 3 변환, 구간 겹침(B5)
- [X] T020 [P] [US1] 본문 스키마 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/baseline-body.spec.ts`
  - data-model.md `baseline@1.overview`(10,000자), `baseline@1.scope`, `baseline@1.items`(200개), `Item.level`(5종),
    `Item.sunsetOn`(sunset일 때만), `Item.description`(2,000자), `Item.replacementNo`(같은 버전·대상 수준 제한)
- [X] T021 [P] [US1] 항목 번호 발급 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/item-numbering.spec.ts`
  - 새 항목만 번호 발급, 기존 번호 유지, 지운 번호 재사용 금지(data-model.md `Item.no`, `Baseline.nextItemNo`, FR-005)
- [X] T022 [P] [US1] 유효 항목 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/effective-items.spec.ts`
  - 상속·재정의·추가 판정(같은 기술 + 범위 겹침), 범위 안 겹치면 추가, 기반 항목 중복 재정의 검출(B7, FR-010b)
- [X] T023 [P] [US1] 사전 검사 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/readiness.spec.ts`
  - data-model.md "검증 규칙 요약"의 `incomplete`·`grounds-scope`·`item-overlap`·`sunset-date`·`override-overlap`·
    `missing-replacement`(경고) 각 케이스와 항목 번호 반환
- [X] T024 [P] [US1] 작성 통합 테스트를 쓴다: `apps/api/test/integration/baselines.int.spec.ts`
  - 금융 TA 초안 생성(`BSL-TA-NNNN`, v1 draft), 다른 영역·영업 403, 저장 시 번호 발급·`baseline_item` 행 재작성
  - `If-Match` 충돌 409, 근거 후보는 범위를 덮는 승인 원칙만, 기반 후보는 같은 영역 전사 공통 승인 기준선만
  - 기반 지정 후 응답 항목에 상속 표시, 전사 공통 기준선에 기반 지정 422, 편집자 기록
- [X] T025 [P] [US1] 작성 E2E를 쓴다: `apps/web/e2e/baselines.spec.ts`
  - 새 기준선 → 근거 선택 → 항목 추가(기술 즉시 등록 포함) → 새로고침 후 유지 → 검토 요청 시 겹침 안내 + axe

### Implementation for User Story 1

- [X] T026 [US1] 기준선 스키마 마이그레이션을 만든다: `apps/api/prisma/migrations/0017_baselines/migration.sql`,
  `apps/api/prisma/schema/baselines.prisma`
  - data-model.md `Baseline.artifactId`·`Baseline.nextItemNo`·`Baseline.replacedByArtifactId`
  - data-model.md `BaselineItem.versionId`·`BaselineItem.itemNo`·`BaselineItem.technologyId`·`BaselineItem.categoryId`·
    `BaselineItem.minVersion`·`BaselineItem.maxVersion`·`BaselineItem.minKey`·`BaselineItem.maxKey`·`BaselineItem.level`·
    `BaselineItem.sunsetOn`·`BaselineItem.replacementNo`·`BaselineItem.position`과 인덱스
    `BaselineSunsetNotice.versionId`·`BaselineSunsetNotice.itemNo`·`BaselineSunsetNotice.notifiedAt`, enum `BaselineLevel`
  - 기존 BSL 버전 본문 변환과 `baseline` 행 생성(B14)
- [X] T027 [P] [US1] 버전 범위 도메인을 만든다: `apps/api/src/modules/baselines/domain/version-range.ts`
- [X] T028 [P] [US1] 본문 스키마(zod)와 평문 추출기를 만든다: `apps/api/src/modules/baselines/domain/baseline-body.ts`
  - data-model.md `baseline@1.overview`·`baseline@1.scope`·`baseline@1.items`, `Item.no`·`Item.technologyId`·`Item.categoryId`·
    `Item.minVersion`·`Item.maxVersion`·`Item.level`·`Item.sunsetOn`·`Item.description`·`Item.replacementNo`, `title`·`summary` 규칙
  - 평문에는 개요 + 항목 기술 이름·별칭을 넣는다
- [X] T029 [P] [US1] 항목 번호·유효 항목·사전 검사 도메인을 만든다: `apps/api/src/modules/baselines/domain/item-numbering.ts`,
  `apps/api/src/modules/baselines/domain/effective-items.ts`, `apps/api/src/modules/baselines/domain/readiness.ts`
- [X] T030 [P] [US1] 기준선 접근 판정을 만든다(원칙과 같은 영역·범위 규칙, 유형 BSL):
  `apps/api/src/modules/baselines/domain/baseline-access.ts`
- [X] T031 [US1] 저장소를 만든다(본문 저장과 같은 트랜잭션에서 `baseline_item` 재작성, 번호 증가. data-model.md
  `BaselineItem.minKey`·`BaselineItem.maxKey`는 T027 함수로 계산, `BaselineItem.position`은 본문 배열 순서):
  `apps/api/src/modules/baselines/application/baseline.repository.ts`,
  `apps/api/src/modules/baselines/infrastructure/prisma-baseline.repository.ts`
- [X] T032 [US1] 작성 명령을 만든다: `apps/api/src/modules/baselines/application/baseline-writer.ts`
  - 생성, 초안 저장(반려 → 작성 중, 번호 발급, 근거 `setReferences(grounds)`, 기반 `setReferences(extends)`, 범위 `setDivisions`,
    편집자 기록), 근거·기반 후보 조회(FR-008·FR-010a)
  - data-model.md `Item.technologyId`는 저장 시 `resolve` 결과로 정리하고 사용 중지 기술은 새 항목에서 거부한다.
    `Item.categoryId`는 기존 항목이 쓰던 사용 중지 카테고리만 유지하고 새로 고를 때는 사용 중인 카테고리만 허용한다
  - 감사: `baseline.created`, 버전·편집자별 첫 저장 `baseline.draft_edited`, 검토 요청 시점 본문 지문(FR-029, 002와 같은 방식)
- [X] T033 [US1] 컨트롤러와 DTO를 만든다: `apps/api/src/modules/baselines/presentation/baselines.controller.ts`,
  `apps/api/src/modules/baselines/presentation/dto/baseline.dto.ts`
  - contracts/openapi.yaml `POST /baselines`, `GET·PATCH /baselines/{code}/versions/{versionNo}`(ETag·If-Match),
    `grounds-candidates`, `base-candidates`. 응답에 `problems`(사전 검사) 포함
- [X] T034 [US1] OpenAPI 명세와 생성 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client`
- [X] T035 [P] [US1] 기술 콤보박스(검색 + 즉시 등록, 중복이면 기존 기술 제안)를 만든다:
  `apps/web/src/features/baselines/technology-combobox.tsx`
- [X] T036 [P] [US1] 근거 원칙·기반 기준선 선택기를 만든다: `apps/web/src/features/baselines/grounds-picker.tsx`,
  `apps/web/src/features/baselines/base-picker.tsx`
- [X] T037 [US1] 항목 표 편집기를 만든다: `apps/web/src/features/baselines/items-editor.tsx`,
  `apps/web/src/features/baselines/level-badge.tsx`
  - 카테고리·채택 수준은 표준 `SpringDropdown`, 최소·최대 버전 입력, 퇴출 예정일 때만 기한, 설명 펼침, 대체 항목 선택
  - 행 추가·삭제·끌기·키보드 이동(`@dnd-kit/sortable`), 상속 항목은 흐리게 + "재정의" 버튼, 항목 옆 검사 결과
  - 채택 수준은 색 + 아이콘 + 글자(FR-004)
- [X] T038 [US1] 기준선 편집기(이름·개요·범위·기반·근거·항목, 자동 저장·충돌은 review-editor 공용)를 만든다:
  `apps/web/src/features/baselines/baseline-editor.tsx`
- [X] T039 [US1] 새로 만들기·편집 화면을 만든다(이미지 헤더 AdminHeading): `apps/web/src/app/(shell)/baselines/new/page.tsx`,
  `apps/web/src/app/(shell)/baselines/[code]/edit/page.tsx`, `apps/web/src/app/(shell)/baselines/baseline-options.ts`

**Checkpoint**: US1 테스트 통과. 초안 작성·자동 저장·번호·상속 표시 동작

---

## Phase 4: User Story 2 - 기준선을 검토·승인하거나 반려한다 (Priority: P1)

**Goal**: 원칙과 같은 다중 검토로 기준선을 확정하고, 항목 단위 댓글로 의견을 주고받는다

**Independent Test**: A가 B·C를 검토자로 요청 → B 승인 후 검토 중, C 승인 후 같은 부문 영업에게 보임. 편집자는 검토자가 될 수 없음

### Tests for User Story 2

- [X] T040 [P] [US2] 기준선 전이 규칙 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/baseline-rules.spec.ts`
  - 직접 커널 전이 거부, 승인 시 근거·기반 낡음 거부, 사전 검사 재확인
- [X] T041 [P] [US2] 검토 통합 테스트를 쓴다: `apps/api/test/integration/baselines.int.spec.ts`(describe 추가)
  - 사전 검사 422 각 type, 부분 승인 → 전원 승인, 즉시 반려, 철회·재요청 초기화, 자기 승인 403, 부문 덮개
  - 항목 댓글(`anchor = item:{no}`) 알림, 승인 후 영업 노출, 근거 원칙 폐기 후 승인 409
  - 감사: 생성·첫 저장·요청 지문·검토자별 결정·전이가 감사 이력에 남음(FR-029)
- [X] T042 [P] [US2] 검토 E2E를 쓴다: `apps/web/e2e/baselines.spec.ts`(test 추가)
  - 검토 요청 → 항목 댓글 → 검토자 둘 승인 → 영업 사용자 조회 + axe

### Implementation for User Story 2

- [X] T043 [US2] 기준선 전이 규칙과 검토 프로필을 만든다: `apps/api/src/modules/baselines/domain/baseline-rules.ts`,
  `apps/api/src/modules/baselines/application/baseline-review-profile.ts`
  - contracts/kernel-changes.md `ReviewProfile` 기준선 열(`checkReady`·`onApproved`·`onDeprecated`·`inbox`·`link`)
- [X] T044 [US2] 검토 경로를 컨트롤러에 더한다(002와 같은 요청·응답, 공통 모듈 호출):
  `apps/api/src/modules/baselines/presentation/baselines.controller.ts`
  - `reviewer-candidates`, `review-request`(POST·DELETE), `review-request/reviewers`, `decisions`
- [X] T045 [US2] 기준선 댓글 정책(해당 영역 아키텍트 + 지정 검토자)을 커널에 등록한다:
  `apps/api/src/modules/baselines/domain/baseline-rules.ts`, `apps/api/src/modules/baselines/baselines.module.ts`
- [X] T046 [US2] OpenAPI 명세와 생성 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client`
- [X] T047 [US2] 항목 댓글 UI를 만든다(항목 행의 댓글 개수 배지, 항목 지정 댓글 쓰기, 스레드에 항목 표시):
  `apps/web/src/features/comments/comment-thread.tsx`, `apps/web/src/features/baselines/item-comments.tsx`
- [X] T048 [US2] 상세 최소 화면(유효 항목 표·검토 패널·댓글)을 만든다: `apps/web/src/app/(shell)/baselines/[code]/page.tsx`,
  `apps/web/src/features/baselines/effective-items-table.tsx`

**Checkpoint**: US2 테스트 통과. 002 원칙 검토 회귀 없음

---

## Phase 5: User Story 3 - 기준선을 찾아보고 인용한다 (Priority: P1)

**Goal**: 목록 필터·검색, 상세(근거·참조 양방향·버전 이력), 항목 단위 비교, 항목 인용

**Independent Test**: seed 기준선으로 "기술 카테고리 데이터베이스" + "Kafka" 검색, 항목 인용 복사, v1/v2 항목 비교 확인

### Tests for User Story 3

- [X] T049 [P] [US3] 조회 통합 테스트를 쓴다: `apps/api/test/integration/baselines.int.spec.ts`(describe 추가)
  - 영업은 승인만, 다른 부문 404, 항목 카테고리 필터·기술 이름·별칭 검색, 번호 페이지, 폐기 기본 제외
  - 상세 근거의 최신 버전 안내, 원칙 상세 "참조하는 산출물"에 기준선 노출, 버전 주소, ⌘K 검색
- [X] T050 [P] [US3] 조회 E2E를 쓴다: `apps/web/e2e/baselines.spec.ts`(test 추가)
  - 목록 필터(표준 드롭다운)·주소 공유, 항목 인용 복사, 인용 주소 강조, 버전 비교 + axe

### Implementation for User Story 3

- [X] T051 [US3] 목록·상세 조회를 만든다: `apps/api/src/modules/baselines/application/baseline-queries.ts`,
  `apps/api/src/modules/baselines/application/baseline-views.ts`
  - 목록은 커널 목록 + `baseline_item` 카테고리·기술 조건(B3), 번호 페이지 `{items,total,page,limit}`
  - 상세는 유효 항목, 근거·기반 `PrincipleRef`·`BaselineRef`(최신 버전·상태), 참조되는 산출물, 버전 이력
  - 재검토 필요 원인 `needsReviewCauses`는 research.md B15대로 계산한다
- [X] T052 [US3] 목록·상세 경로를 더한다: `apps/api/src/modules/baselines/presentation/baselines.controller.ts`
  - contracts/openapi.yaml `GET /baselines`, `GET /baselines/{code}`
- [X] T053 [US3] OpenAPI 명세와 생성 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client`
- [X] T054 [P] [US3] 목록 화면을 만든다(이미지 헤더, 한 줄 툴바, `FilterSelect`, 화면 맞춤 번호 페이지, 투명 표):
  `apps/web/src/app/(shell)/baselines/page.tsx`, `apps/web/src/features/baselines/baseline-list.tsx`,
  `apps/web/src/features/baselines/baseline-filters.ts`
- [X] T055 [US3] 상세 화면을 완성한다(이미지 헤더, 근거·기반 카드, 버전 이력, 참조 양방향, 항목 인용 복사, `#item-N` 강조,
  태그·기술 카테고리 편집 — 002 `metadata-editor.tsx`를 `apps/web/src/features/review-editor/`로 옮겨 함께 씀, FR-002):
  `apps/web/src/app/(shell)/baselines/[code]/page.tsx`, `apps/web/src/app/(shell)/baselines/[code]/v/[versionNo]/page.tsx`,
  `apps/web/src/features/baselines/effective-items-table.tsx`
- [X] T056 [P] [US3] 항목 단위 버전 비교 화면을 만든다(추가·삭제·수준·범위·설명 변경, 근거·기반 차이):
  `apps/web/src/app/(shell)/baselines/[code]/compare/page.tsx`, `apps/web/src/features/baselines/baseline-diff.tsx`
- [X] T057 [P] [US3] ⌘K 검색 결과에 기준선을 표시한다: `apps/web/src/app/(shell)/command-palette.tsx`

**Checkpoint**: MVP(US1~US3) 완료. 작성 → 검토 → 조회·인용 흐름 확인

---

## Phase 6: User Story 4 - 기술 기준표로 "무엇을 써도 되는가"를 확인한다 (Priority: P2)

**Goal**: 카테고리 × 채택 수준 기준표, 재정의·충돌 표시, 반출

**Independent Test**: seed의 전사 공통·금융(기반)·항공(기반 없음) 기준선으로 부문별 Oracle 표시(재정의/충돌)와 반출 감사 확인

### Tests for User Story 4

- [X] T058 [P] [US4] 기준표 계산 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/radar.spec.ts`
  - 부문 필터 시 재정의된 기반 항목 제외, 전체 보기 시 재정의 부문 표시, 상속 관계 없는 기준선끼리 다른 수준 = 충돌,
    같은 기준선 안 범위별 수준 차이는 충돌 아님, 병합된 기술 묶음, 칸 정렬(FR-024~FR-026a)
- [X] T059 [P] [US4] 기준표·반출 통합 테스트를 쓴다: `apps/api/test/integration/baselines.int.spec.ts`(describe 추가)
  - 노출 범위(다른 부문 기준선 항목 미포함), 폐기 기준선 제외, 반출 권한 403·감사 범위, 5,000개 1초(SC-005, 성능 seed 사용)
- [X] T060 [P] [US4] 기준표 E2E를 쓴다: `apps/web/e2e/baselines.spec.ts`(test 추가)
  - 부문 필터·검색 강조·충돌만 보기·항목 상세 패널·인쇄 워터마크 + axe

### Implementation for User Story 4

- [X] T061 [US4] 기준표 도메인과 조회를 만든다: `apps/api/src/modules/baselines/domain/radar.ts`,
  `apps/api/src/modules/baselines/application/radar-query.ts`(B8)
- [X] T062 [US4] 기준표·반출 경로를 더한다: `apps/api/src/modules/baselines/presentation/radar.controller.ts`,
  `apps/api/src/modules/baselines/application/baseline-exports.ts`
  - contracts/openapi.yaml `GET /baselines/radar`, `POST /baselines/exports`, 감사 `baseline.exported`(범위 필드는 `baselineCode` 등 `code` 이외 이름)
- [X] T063 [US4] OpenAPI 명세와 생성 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client`
- [X] T064 [US4] 기준표 화면을 만든다(이미지 헤더, 영역·부문 `FilterSelect`, 검색, 충돌만 보기, 카테고리 × 수준 칸, 항목 상세
  패널, 기한 D-N·기한 지남, 재정의 안내): `apps/web/src/app/(shell)/baselines/radar/page.tsx`,
  `apps/web/src/features/baselines/radar-board.tsx`, `apps/web/src/features/baselines/radar-entry-panel.tsx`
- [X] T065 [P] [US4] 인쇄 화면 2종을 만든다(002 print-layout 재사용, 워터마크): `apps/web/src/app/(print)/baselines/radar/print/page.tsx`,
  `apps/web/src/app/(print)/baselines/[code]/print/page.tsx`

**Checkpoint**: US4 테스트 통과

---

## Phase 7: User Story 5 - 개정·폐기·대체하고 원칙 변경에 대응한다 (Priority: P2)

**Goal**: 개정(번호 유지), 폐기·대체, 근거·기반 변경 전파 확인, 퇴출 기한 경과, 재검토 완료

**Independent Test**: 근거 원칙 v2 승인 → 기준선 재검토 필요·할 일, 재검토 완료로 해제, 기반 기준선 개정 → 부문 기준선 재검토 필요,
cron 호출 → 기한 경과 할 일(중복 없음)

### Tests for User Story 5

- [X] T066 [P] [US5] 기한 경과 판정 단위 테스트를 쓴다: `apps/api/src/modules/baselines/domain/sunset.spec.ts`
  - KST 날짜 경계, 이미 알린 항목 제외(data-model.md `BaselineSunsetNotice.versionId`·`BaselineSunsetNotice.itemNo`), 최신 승인본만
- [X] T067 [P] [US5] 개정·전파 통합 테스트를 쓴다: `apps/api/test/integration/baselines.int.spec.ts`(describe 추가)
  - 개정 초안이 번호·근거·기반 복사, 열린 개정 하나, 근거 원칙 개정·폐기 → 재검토 필요(원인 문구), 기반 개정·폐기 →
    재검토 필요, 재검토 완료(의견 10자) 해제·감사, 폐기 요청·대체 기준선, cron 비밀값 401·처리·멱등
- [X] T068 [P] [US5] 개정·재검토 E2E를 쓴다: `apps/web/e2e/baselines.spec.ts`(test 추가)

### Implementation for User Story 5

- [X] T069 [US5] 개정·폐기·재검토 완료 경로를 더한다: `apps/api/src/modules/baselines/application/baseline-writer.ts`,
  `apps/api/src/modules/baselines/presentation/baselines.controller.ts`
  - contracts/openapi.yaml `POST /baselines/{code}/revisions`, `deprecation-request`, `DELETE …/needs-review`,
    data-model.md `Baseline.replacedByArtifactId`(승인된 다른 BSL만)
- [X] T070 [US5] 퇴출 기한 Cron을 만든다: `apps/api/src/modules/baselines/domain/sunset.ts`,
  `apps/api/src/modules/baselines/application/sunset-check.ts`, `apps/api/src/modules/baselines/presentation/cron.controller.ts`,
  `apps/api/vercel.json`(crons, 매일 15:10 UTC = 00:10 KST), `apps/api/.env.example`(`CRON_SECRET` 이름만)
  - 커널 `flagNeedsReview` + 할 일 `baseline_sunset_passed`, data-model.md `BaselineSunsetNotice.notifiedAt` 기록(B10)
- [X] T071 [US5] OpenAPI 명세와 생성 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client`
- [X] T072 [US5] 상세 화면에 개정·폐기(HoldButton)·재검토 완료(원인 목록 + 의견)·"B로 대체됨"을 더한다:
  `apps/web/src/app/(shell)/baselines/[code]/page.tsx`, `apps/web/src/features/baselines/needs-review-panel.tsx`
- [X] T073 [P] [US5] 편집기에 기반 버전 올리기와 "새 기반에서 사라진 항목 → 추가 항목" 안내를 더한다:
  `apps/web/src/features/baselines/base-picker.tsx`, `apps/web/src/features/baselines/items-editor.tsx`

**Checkpoint**: US5 테스트 통과

---

## Phase 8: User Story 6 - 내 할 일과 알림으로 기준선 업무를 이어간다 (Priority: P3)

**Goal**: 기준선 이벤트를 할 일·알림 종류로 정리한다

**Independent Test**: 검토 요청·반려·승인·검토자 필요·기한 경과·근거 변경 각 이벤트 뒤 할 일·알림이 생기고 처리하면 사라짐

- [X] T074 [P] [US6] 할 일·알림 통합 테스트를 쓴다: `apps/api/test/integration/baselines.int.spec.ts`(describe 추가)
  - research.md B13 표의 각 종류 생성·완료 조건
- [X] T075 [US6] 할 일·알림 종류의 화면 문구·아이콘·링크를 더한다: `apps/web/src/messages/ko.json`(`inbox.kinds.baseline_*`),
  `apps/web/src/app/(shell)/notification-bell.tsx`, `apps/web/src/features/inbox/`
- [X] T076 [US6] 할 일 화면에서 기준선 항목 정보(이름·ID·항목 수·원인)를 보여 준다: `apps/api/src/modules/baselines/application/baseline-review-profile.ts`,
  `apps/web/src/features/inbox/`

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T077 [P] 분류 관리에 "기술" 탭을 더한다(검색, 등록, 이름·별칭·기본 카테고리 수정, 사용 중지, 병합 대화상자, 사용 수):
  `apps/web/src/app/(shell)/admin/taxonomy/page.tsx`, `apps/web/src/features/taxonomy/technology-table.tsx`,
  `apps/web/src/features/taxonomy/merge-technology-dialog.tsx`
- [X] T078 [P] dev seed에 quickstart 시험 데이터를 더한다(PRN-TA-0001, BSL-TA-0001~0003): `apps/api/prisma/seed.dev.ts`
- [X] T079 [P] 성능 seed 스크립트를 만든다(기준선 N개 × 항목 M개): `apps/api/scripts/seed-baselines.ts`
- [X] T080 [P] 감사 이력 화면에 기준선·기술 행위 이름과 색을 더한다: `apps/web/src/messages/ko.json`(`audit.actions`),
  `apps/web/src/features/audit/audit-table.tsx`
- [X] T081 [P] 접근성 E2E 셸 목록에 기준선 화면을 더한다: `apps/web/e2e/a11y.spec.ts`(`/baselines`, `/baselines/radar`)
- [X] T082 홈 화면에 기준선 진입(최근 승인 기준선·기술 기준표 바로가기)을 더한다: `apps/web/src/app/(shell)/page.tsx`
- [X] T083 ADR-0020을 Accepted로 바꾸고 색인을 갱신한다: `docs/adr/0020-shared-review-workflow.md`, `docs/adr/README.md`
- [X] T084 전체 회귀를 돌린다: `pnpm --filter api test`, `pnpm --filter api test:int`, `pnpm --filter web test`,
  `pnpm --filter web exec playwright test`(capture API로만), lint·typecheck
- [ ] T085 운영 DB에 기존 BSL이 있는지 읽기 전용 쿼리로 확인하고 결과를 기록한다(B14): `specs/003-architecture-baselines/quickstart.md`
- [ ] T086 사용자에게 운영 마이그레이션 0014~0017 적용과 Vercel API 프로젝트 `CRON_SECRET` 추가를 요청한다(사용자 작업)
- [ ] T087 quickstart 수동 시나리오 1~9를 확인한다(사용자 작업): `specs/003-architecture-baselines/quickstart.md`

---

## Phase 10: User Story 7 - 세부 분류·스펙·기술 관계 (Priority: P2)

**Goal**: 기술 카테고리 2단계, 소분류별 스펙 틀과 항목 스펙, 기술 간 관계(FR-031~FR-037, `taxonomy-draft.md`)

**Independent Test**: 클라우드 > 컴퓨팅 항목에 vCPU ≥ 4를 적어 승인하면 상세·기준표·비교에 보이고, Spring Boot 표준 + Java 전부
금지로 검토를 요청하면 관계 경고가 보이지만 요청은 된다.

### Data & Domain

- [X] T088 [US7] 마이그레이션 `0018_taxonomy_hierarchy_specs_relations`: `taxonomy_term.parent_id`·`spec_template`,
  `technology_relation`(+enum, CHECK, 고유), 조회용 항목 행의 예전 카테고리를 기술 기본 소분류로 옮김:
  `apps/api/prisma/migrations/`, `apps/api/prisma/schema/taxonomy.prisma` (data-model TaxonomyTerm.parentId·specTemplate, TechnologyRelation)
- [X] T089 [P] [US7] 스펙 틀·스펙 값 도메인(형식 검사, 짧은 표시)과 단위 테스트: `apps/api/src/modules/taxonomy/domain/spec-template.ts`,
  `apps/api/src/modules/baselines/domain/item-specs.ts` (data-model SpecField, Item.specs)
- [X] T090 [P] [US7] 기술 관계 도메인(중복·자기·순환 검사)과 단위 테스트: `apps/api/src/modules/taxonomy/domain/technology-relation.ts`
- [X] T091 [US7] 본문 스키마에 `specs`를 더하고 저장 시 틀 복사·검사, 카테고리는 소분류만: `apps/api/src/modules/baselines/domain/baseline-body.ts`,
  `apps/api/src/modules/baselines/application/baseline-writer.ts`
- [X] T092 [US7] 사전 검사 `relation-conflict` 경고: `apps/api/src/modules/baselines/domain/readiness.ts`(+spec)

### API

- [X] T093 [US7] 분류 API: 용어에 `parentId`·`specTemplate`, 관리자 생성·수정 시 상위·틀 지정, 목록 필터의 대분류 확장:
  `apps/api/src/modules/taxonomy/`, `apps/api/src/modules/baselines/application/baseline-queries.ts`
- [X] T094 [US7] 기술 관계 API(`GET/POST /technologies/{id}/relations`, `DELETE /technologies/{id}/relations/{relationId}`), 병합 시 관계 이전, 감사:
  `apps/api/src/modules/taxonomy/`
- [X] T095 [US7] 항목·기준표 응답에 스펙, 기술 관계, 대분류를 싣고 예전 카테고리를 읽을 때 소분류로 해석: `apps/api/src/modules/baselines/application/baseline-views.ts`, `radar-query.ts`, DTO
- [X] T096 [US7] seed: 대·소분류와 스펙 틀, 기술 목록 재분류·확장, 기본 관계: `apps/api/prisma/taxonomy.ts`, `apps/api/prisma/technologies.ts`, `apps/api/prisma/seed.ts`
- [X] T097 [US7] 통합 테스트(스펙 저장·형식 거부, 관계 추가·순환 거부·병합 이전, 관계 경고, 대분류 필터): `apps/api/test/`
- [X] T098 [US7] OpenAPI 생성·클라이언트 재생성·계약 문서 갱신: `specs/003-architecture-baselines/contracts/`

### Web

- [X] T099 [US7] 편집기: 대분류 > 소분류 선택, 스펙 칸(틀 + 자유 칸), "함께 정할 기술" 제안, 후속 기술 대체 후보 우선: `apps/web/src/features/baselines/items-editor.tsx`
- [X] T100 [P] [US7] 상세 표·인쇄본에 스펙 칩과 관계, 표를 대분류 > 소분류로 묶음: `effective-items-table.tsx`, `baseline-print.tsx`
- [X] T101 [P] [US7] 기준표: 대분류 행 + 소분류 구분, 카드 스펙, 패널 관계, 선택 시 관련 카드 강조: `radar-board.tsx`
- [X] T102 [P] [US7] 버전 비교에 스펙 변경: `baseline-diff.tsx`
- [X] T103 [US7] 분류 관리: 대·소분류 트리, 스펙 틀 편집, 기술 관계 편집: `apps/web/src/features/taxonomy/`
- [X] T104 [US7] E2E(스펙 입력·표시, 관계 제안·경고)와 접근성: `apps/web/e2e/baselines.spec.ts`

**Checkpoint**: 세부 분류·스펙·관계가 작성·검토·조회·기준표·비교에 반영되고 기존 기준선이 그대로 읽힌다.

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → US1(3) → US2(4) → US3(5) → US4(6) → US5(7) → US6(8) → Polish(9)
- Foundational은 002 원칙의 검토 테이블·코드를 옮기므로 반드시 먼저 끝내고 002 테스트 전부 통과를 확인한다.

### User Story Dependencies

| 스토리 | 의존 | 비고 |
| --- | --- | --- |
| US1 | Foundational | MVP 시작 |
| US2 | US1 | 검토할 초안이 필요. 상세 최소 화면(T048)을 여기서 만든다 |
| US3 | US1 | 조회 API는 US1 뒤 가능. 승인본 노출 확인은 US2 뒤 |
| US4 | US2 | 승인본이 있어야 기준표에 나온다 |
| US5 | US2 | 승인본 필요. US4와 병행 가능 |
| US6 | US2 | 할 일 종류는 US2·US5에서 만들어지고 여기서 정리 |

### Within Each User Story

- 테스트 작성·실패 확인 → 스키마·도메인 → 저장소 → 명령·조회 → 컨트롤러 → 명세·클라이언트 갱신 → 화면
- 같은 파일을 고치는 작업은 순서대로 한다
  - `baselines.controller.ts`(T033 → T044 → T052 → T069)
  - `baselines.int.spec.ts`(describe 단위로 나눠 쓰되 같은 파일)
  - `baselines.spec.ts`(E2E)
  - `baseline-writer.ts`(T032 → T069), `items-editor.tsx`(T037 → T073)
  - `openapi.json`

### Parallel Opportunities

- Setup: T001~T004
- Foundational: 테스트 T005~T008, 기술 스키마 T014·seed T016. 마이그레이션(T009 → T012 → T014 → T026)은 순서대로 한다
- 스토리 내부: 모든 `[P]` 테스트, 서로 다른 도메인 파일(T027~T030), 화면 컴포넌트(T035·T036)
- US4와 US5는 US2 뒤 동시에 진행할 수 있다

---

## Parallel Example: User Story 1

```bash
# 테스트 먼저
Task: "T019 버전 범위 단위 테스트 apps/api/src/modules/baselines/domain/version-range.spec.ts"
Task: "T020 본문 스키마 단위 테스트 apps/api/src/modules/baselines/domain/baseline-body.spec.ts"
Task: "T022 유효 항목 단위 테스트 apps/api/src/modules/baselines/domain/effective-items.spec.ts"
Task: "T023 사전 검사 단위 테스트 apps/api/src/modules/baselines/domain/readiness.spec.ts"

# 도메인 동시 작성
Task: "T027 버전 범위 apps/api/src/modules/baselines/domain/version-range.ts"
Task: "T028 본문 스키마 apps/api/src/modules/baselines/domain/baseline-body.ts"
Task: "T029 번호·유효 항목·사전 검사 apps/api/src/modules/baselines/domain/"

# 화면 부품 동시 작성
Task: "T035 기술 콤보박스 apps/web/src/features/baselines/technology-combobox.tsx"
Task: "T036 근거·기반 선택기 apps/web/src/features/baselines/grounds-picker.tsx, base-picker.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1~3)

1. Phase 1 Setup
2. Phase 2 Foundational(검토 공통화, 002 회귀 없음 확인)
3. Phase 3 US1 → Phase 4 US2 → Phase 5 US3
4. 확인: 기준선을 쓰고, 지정 검토자 전원 승인을 받고, 목록·상세에서 찾아 항목 단위로 인용
5. 운영 마이그레이션 0014~0017 적용(사용자) 후 배포

### Incremental Delivery

각 스토리가 끝나면 `main` 위로 rebase해 fast-forward로 병합한다. 운영 DB 마이그레이션이 필요한 단계(Foundational, US1)는
사용자가 운영 마이그레이션을 적용한 뒤에만 `main`에 push한다. US4(기준표)와 US5(전파·Cron)는 각각 독립적으로 배포할 수 있다.
Cron은 `CRON_SECRET`이 설정된 뒤에만 동작한다.
