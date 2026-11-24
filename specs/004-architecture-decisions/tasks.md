---
description: "아키텍처 결정 기록 관리 구현 작업 목록"
---

# Tasks: 아키텍처 결정 기록 관리 (Architecture Decision Records)

**Input**: `specs/004-architecture-decisions/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 도메인 규칙: 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패 포함)
- ADR 상태 전이(헌장 IV 명시): E2E + axe(라이트·다크). E2E는 실제 메일·문자를 보내지 않는다(capture)
- 002 원칙·003 기준선 단위·통합·E2E는 회귀로 계속 통과해야 한다

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별 phase로 나눈다. 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다.
근거는 `research.md`의 D 번호로 적는다.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 다른 파일을 다루고 미완료 작업에 의존하지 않아 병렬 가능
- **[Story]**: US1~US7 (spec.md 사용자 스토리)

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

**Purpose**: 기록·뼈대

- [X] T001 ADR-0021(수행팀 ADR 제안 + 검토자 요건 확장 지점)을 Proposed로 쓰고 색인에 더한다: `docs/adr/0021-adr-proposals-and-reviewer-requirements.md`, `docs/adr/README.md`
- [X] T002 [P] 001 spec 역할표(FR-014)의 수행팀 칸을 "리뷰 요청, 체크리스트 응답, ADR 제안"으로 고친다: `specs/001-common-foundation/spec.md`
- [X] T003 [P] `decisions` 모듈 뼈대(빈 모듈·index)와 앱 모듈 등록: `apps/api/src/modules/decisions/decisions.module.ts`, `apps/api/src/modules/decisions/index.ts`, `apps/api/src/app.module.ts`
- [X] T004 [P] 웹 메시지 네임스페이스 `adrs`·`systems`와 사이드바 "ADR" 그룹(목록·타임라인), ADR 화면의 사이드바 주 버튼 "새 ADR"(`prefix: '/adrs'`, 권한 `adr.create`): `apps/web/src/messages/ko.json`, `apps/web/src/app/(shell)/layout.tsx`, `apps/web/src/app/(shell)/sidebar.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 모든 스토리가 기대는 커널·공통 모듈·분류·기준선 변경(contracts/kernel-changes.md)

**⚠️ CRITICAL**: 이 phase가 끝나기 전에는 스토리 작업을 시작하지 않는다.

### Tests

- [X] T005 [P] 정책 단위 테스트를 고친다: 수행팀은 자기 부문 ADR 작성(제안) 가능, 다른 부문·PRN·BSL은 불가: `apps/api/src/shared/authz/policy.spec.ts`
- [X] T006 [P] 검토자 요건 단위 테스트(요건 충족·미충족·제외된 검토자 무시): `apps/api/src/modules/reviews/domain/reviewer-requirements.spec.ts`
- [X] T007 [P] 시스템 도메인 단위 테스트(정규화·별칭 겹침·병합 해석) — data-model `System.normalizedName`·`System.normalizedAliases`·`System.mergedIntoId`: `apps/api/src/modules/taxonomy/domain/system.spec.ts`
- [X] T008 [P] 기준선 대비 단위 테스트(전사 공통 + 부문, 재정의 적용, 금지·기한 지난 퇴출 예정만, 부문별 판정, 상속 항목 해석): `apps/api/src/modules/baselines/domain/conformance.spec.ts`
- [X] T009 [P] 통합 테스트: 시스템 등록(권한 범위 소속 부문)·409 중복·관리자 수정·병합·인가 실패, 커널 `transferOwner` 감사, `POST /artifacts` ADR 생성 거부: `apps/api/test/integration/systems.int.spec.ts`

### Implementation

- [X] T010 정책 표 `writable.delivery`에 `ADR`을 더하고 `users/get-me`가 수행팀·공통개발에 `adr.propose`, 아키텍트에 `adr.create` 권한을 내도록 한다(D5): `apps/api/src/shared/authz/policy.ts`, `apps/api/src/modules/users/application/get-me.query.ts`
- [X] T011 커널 `ArtifactKernel.transferOwner`와 감사 `artifact.owner_transferred`, 일반 산출물 API의 ADR 생성 차단(D5·D15): `apps/api/src/modules/artifacts/application/artifact-kernel.service.ts`, `apps/api/src/modules/artifacts/presentation/artifacts.controller.ts`
- [X] T012 검토 공통 모듈에 `ReviewProfile.reviewerRequirements`와 요청·검토자 변경·승인 직전 확인, 422 `reviewer-requirement`(data.requirements)를 더한다(D9). 문제 코드는 API·웹 모두 등록: `apps/api/src/modules/reviews/application/review-profile.ts`, `apps/api/src/modules/reviews/application/review-workflow.ts`, `apps/api/src/modules/reviews/domain/reviewer-requirements.ts`, `apps/api/src/shared/problem/problem.ts`, `apps/api/src/shared/errors/domain-error.ts`, `apps/web/src/shared/lib/api/problem.ts`
- [X] T013 시스템 스키마·마이그레이션 `0019_system` — data-model `System`(전 필드): `apps/api/prisma/schema/taxonomy.prisma`, `apps/api/prisma/migrations/0019_system/migration.sql`
- [X] T014 시스템 도메인·서비스·컨트롤러(`/systems` GET·POST, `/systems/{id}` PATCH, `/systems/{id}/merge`)와 `resolve`, 감사 `system.*`, 409 `system-exists`(existing) — data-model `System.name`·`System.normalizedName`·`System.aliases`·`System.normalizedAliases`·`System.divisionId`·`System.active`·`System.mergedIntoId`(D10): `apps/api/src/modules/taxonomy/domain/system.ts`, `apps/api/src/modules/taxonomy/application/system.service.ts`, `apps/api/src/modules/taxonomy/presentation/system.controller.ts`, `apps/api/src/modules/taxonomy/presentation/dto/system.dto.ts`, `apps/api/src/modules/taxonomy/index.ts`
- [X] T015 기준선 모듈에 `BaselineConformance.check`·`resolveItem` 공개 서비스(기준표 유효 항목 규칙 재사용, 결과는 data-model `Conflict.technologyId`·`Conflict.citation`·`Conflict.level`·`Conflict.versionLabel`·`Conflict.division` 모양)(D6·D8): `apps/api/src/modules/baselines/domain/conformance.ts`, `apps/api/src/modules/baselines/application/baseline-conformance.ts`, `apps/api/src/modules/baselines/index.ts`
- [X] T016 OpenAPI 생성·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T017 [P] 공용 시스템 콤보박스(검색·그 자리 등록·기존 안내, 기술 콤보박스와 같은 모양): `apps/web/src/shared/ui/system-combobox.tsx`
- [X] T018 [P] 분류 관리 "시스템" 탭(목록·수정·병합): `apps/web/src/features/taxonomy/system-table.tsx`, `apps/web/src/features/taxonomy/term-table.tsx`
- [X] T019 002·003 회귀(단위·통합·E2E)를 돌려 검토자 요건 확장이 원칙·기준선 동작을 바꾸지 않았는지 확인한다

**Checkpoint**: 시스템 목록·기준선 대비·검토자 요건·담당자 변경이 준비되고 기존 기능 회귀가 없다.

---

## Phase 3: User Story 1 - 결정을 ADR 초안으로 작성한다 (Priority: P1) 🎯 MVP

**Goal**: 아키텍트가 ADR 초안을, 수행팀·공통개발이 제안을 쓰고, 아키텍트가 제안을 넘겨받는다(FR-001~FR-009).

**Independent Test**: 아키텍트로 대안 3개·근거 2개·관련 기술 2개를 넣은 초안을 다시 열어 그대로인지, ID가 `ADR-NNNN`인지 확인한다.
수행팀 제안은 검토 요청 대신 넘겨받기 대기가 보이고, 아키텍트가 넘겨받은 뒤 검토를 요청할 수 있다.

### Tests for User Story 1

- [X] T020 [P] [US1] 본문 스키마 단위 테스트 — data-model `adr@1`의 `context`·`drivers`·`options`·`decision`·`consequences`·`technologyIds`·`systemIds`·`exception`, `Option.name`·`Option.description`·`Option.pros`·`Option.cons` 길이·개수 제약: `apps/api/src/modules/decisions/domain/adr-body.spec.ts`
- [X] T021 [P] [US1] 대안 번호 단위 테스트(새 대안만 발급, 지운 번호 재사용 금지, 결정 키 `no:`/`index:` 해석) — data-model `Option.no`, `Adr.nextOptionNo`: `apps/api/src/modules/decisions/domain/option-numbering.spec.ts`
- [X] T022 [P] [US1] 사전 검사 단위 테스트(제목·배경·결정 없음, 대안 2개 미만, 근거·관련 기술 0개 경고, 대체 대상 상태): `apps/api/src/modules/decisions/domain/readiness.spec.ts`
- [X] T023 [P] [US1] 통합 테스트: 아키텍트 생성(영역·부문 권한)·403 인가 실패·저장(If-Match 409)·근거(원칙 버전, 기준선 항목·상속 항목 해석)·관련 기술·시스템 저장, 수행팀 제안 생성·검토 요청 403 `proposal-not-owned`·아키텍트 넘겨받기(감사 `artifact.owner_transferred`)·제안 돌려보내기(사유 필수)·다른 부문 아키텍트 403: `apps/api/test/integration/decisions.int.spec.ts`

### Implementation for User Story 1

- [X] T024 [US1] 스키마·마이그레이션 `0020_decisions` — data-model `Adr.architectArea`·`Adr.nextOptionNo`·`Adr.supersededByArtifactId`, `AdrGroundItem.versionId`·`AdrGroundItem.referenceId`·`AdrGroundItem.itemNo`, `AdrTechnology.versionId`·`AdrTechnology.technologyId`, `AdrSystem.versionId`·`AdrSystem.systemId`: `apps/api/prisma/schema/decisions.prisma`, `apps/api/prisma/migrations/0020_decisions/migration.sql`
- [X] T025 [P] [US1] 본문 도메인(zod `adr@1`, 형식 검사, summary·plainText) — data-model `adr@1` 전 필드와 `Option.no`·`Option.name`·`Option.description`·`Option.pros`·`Option.cons`(D2): `apps/api/src/modules/decisions/domain/adr-body.ts`
- [X] T026 [P] [US1] 대안 번호·결정 키 해석(D3): `apps/api/src/modules/decisions/domain/option-numbering.ts`
- [X] T027 [P] [US1] 사전 검사 도메인(차단·경고, 문제 유형): `apps/api/src/modules/decisions/domain/readiness.ts`
- [X] T028 [US1] 저장소(Prisma, 조회용 행 다시 쓰기 D11, 근거 항목 행 D6): `apps/api/src/modules/decisions/application/adr.repository.ts`, `apps/api/src/modules/decisions/infrastructure/prisma-adr.repository.ts`
- [X] T029 [US1] 작성 서비스: 생성(아키텍트·제안), 초안 저장(번호·근거·관련 기술·시스템 resolve·대체 지정), 넘겨받기(`transferOwner`, 제안 작성자 편집자 유지, `adr_proposal_waiting` 할 일 정리), 제안 돌려보내기(아키텍트, 사유 10자 이상 → 폐기 + 작성자 알림 + 대기 할 일 정리, FR-001a)(D5·D6): `apps/api/src/modules/decisions/application/adr-writer.ts`
- [X] T030 [US1] 버전 뷰(본문 해석·근거 상태·기준선 대비 결과·사전 검사·권한·etag): `apps/api/src/modules/decisions/application/adr-views.ts`
- [X] T031 [US1] 컨트롤러·DTO(`POST /adrs`, `GET/PATCH /adrs/{code}/versions/{n}`, `POST /adrs/{code}/takeover`, `POST /adrs/{code}/proposal-return`, `grounds-candidates`, `supersede-candidates`)와 OpenAPI·클라이언트 재생성: `apps/api/src/modules/decisions/presentation/adrs.controller.ts`, `apps/api/src/modules/decisions/presentation/dto/adr.dto.ts`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T032 [P] [US1] 새 ADR 화면(제목·주 영역·적용 범위, 제안 안내): `apps/web/src/app/(shell)/adrs/new/page.tsx`, `apps/web/src/features/adrs/new-adr-form.tsx`
- [X] T033 [US1] ADR 편집기: 배경·결정 동인 목록·대안 표(장단점 목록, 끌기·키보드 순서)·결정 선택·결과 3갈래·관련 기술(기술 콤보박스)·시스템(시스템 콤보박스)·근거 선택기(원칙·기준선 항목)·대체 선택기·사전 검사 패널·자동 저장·충돌 대화상자, 제안이면 "넘겨받기 대기"/아키텍트에게 "담당자로 넘겨받기"·"제안 돌려보내기": `apps/web/src/app/(shell)/adrs/[code]/edit/page.tsx`, `apps/web/src/features/adrs/adr-editor.tsx`, `apps/web/src/features/adrs/options-editor.tsx`, `apps/web/src/features/adrs/list-field.tsx`, `apps/web/src/features/adrs/reference-pickers.tsx`

**Checkpoint**: ADR 초안·제안을 쓰고 넘겨받을 수 있다.

---

## Phase 4: User Story 2 - ADR을 검토·승인하거나 반려한다 (Priority: P1)

**Goal**: 공통 검토 흐름 + 기준선 예외 사유·기준선 쪽 검토자 요건(FR-008·FR-008a·FR-010~FR-013).

**Independent Test**: B·C 전원 승인 시 승인됨·본문 잠김. 금지 기술이면 예외 사유·기준선 검토자 없이 요청 불가.

### Tests for User Story 2

- [X] T034 [P] [US2] 통합 테스트: 검토 요청·부분 승인·반려(사유)·자기 승인 금지, 금지 기술 ADR의 `baseline-exception-required`·`reviewer-requirement`(기준선 영역·부문 아키텍트 필요)·충족 후 승인, 검토 중 새 기준선 승인으로 어긋남이 생기면 승인 409 `baseline-conflict-changed`, 근거 낡음 409, 대안 댓글 anchor, 감사(예외 사유 입력·검토 전이): `apps/api/test/integration/decisions.int.spec.ts`

### Implementation for User Story 2

- [X] T035 [US2] ADR 검토 프로필 등록: 자격(주 영역 + 적용 범위 덮개), 제안 차단, `checkReady`, `reviewerRequirements`(어긋난 기준선마다 요건 D9), 승인 직전 기준선 재검사·근거 상태 확인, 할 일 종류 `adr_*`(D14): `apps/api/src/modules/decisions/application/adr-review.ts`, `apps/api/src/modules/decisions/decisions.module.ts`
- [X] T036 [US2] 검토 요청에 예외 사유 받기 — data-model `adr@1.exception`(reason + 요청 시점 conflicts 스냅숏: `Conflict.technologyId`·`Conflict.citation`·`Conflict.level`·`Conflict.versionLabel`·`Conflict.division`), 감사에 예외 사유 입력 기록(FR-030): `apps/api/src/modules/decisions/application/adr-writer.ts`, `apps/api/src/modules/decisions/presentation/adrs.controller.ts`
- [X] T037 [US2] 상세 화면 검토 패널·검토 요청 대화상자에 예외 사유 입력과 기준선 검토자 요건 안내(충족 표시), 대안 지정 댓글(anchor `option:{no}`): `apps/web/src/shared/review/request-review-dialog.tsx`, `apps/web/src/features/adrs/conformance-panel.tsx`, `apps/web/src/app/(shell)/adrs/[code]/page.tsx`

**Checkpoint**: ADR이 예외 통제를 포함해 승인·반려된다.

---

## Phase 5: User Story 3 - ADR을 찾아보고 인용한다 (Priority: P1)

**Goal**: 목록·상세·버전 주소·비교·인용·⌘K·기술별 결정·반출(FR-019~FR-025·FR-031).

**Independent Test**: 승인 ADR 3개를 필터·검색으로 찾고, 기술 기준표에서 기술을 골라 그 기술의 ADR로 이동한다.

### Tests for User Story 3

- [X] T038 [P] [US3] 통합 테스트: 목록 필터(상태·부문·영역·시스템·기술·분류·태그·검색·대체/폐기 포함)·영업은 승인본만·부문 격리, `GET /technologies/{id}/decisions`, 반출 권한·감사, ⌘K 검색 결과 링크 `/adrs/{code}`: `apps/api/test/integration/decisions.int.spec.ts`
- [X] T039 [P] [US3] 버전 비교 단위 테스트(글 변경·대안 추가·삭제·결정 변경·근거·기술·시스템 변경): `apps/web/src/features/adrs/adr-diff.test.ts`

### Implementation for User Story 3

- [X] T040 [US3] 조회 서비스(목록·상세·기술별 결정)와 컨트롤러(`GET /adrs`, `GET /adrs/{code}`, `GET /technologies/{id}/decisions`, `POST /adrs/exports`), 전역 검색 ADR 링크: `apps/api/src/modules/decisions/application/adr-queries.ts`, `apps/api/src/modules/decisions/application/adr-exports.ts`, `apps/api/src/modules/decisions/presentation/adrs.controller.ts`, `apps/api/src/modules/search/application/search.query.ts`
- [X] T041 [P] [US3] 목록 화면(이미지 헤더·한 줄 툴바·표준 드롭다운·투명 표·번호 페이지네이션): `apps/web/src/app/(shell)/adrs/page.tsx`, `apps/web/src/features/adrs/adr-list.tsx`, `apps/web/src/features/adrs/adr-filters.ts`
- [X] T042 [US3] 상세 화면(결정 요약 → 배경·동인 → 대안 비교 표 → 결과 → 관련 기술·시스템 → 근거·대체·예외 → 참조 산출물 → 버전 이력 → 댓글, 사이드 패널에 공용 메타데이터 편집기로 기술 카테고리(대분류)·태그 지정 FR-003)과 버전 주소·인용 복사(ADR·대안): `apps/web/src/app/(shell)/adrs/[code]/page.tsx`, `apps/web/src/app/(shell)/adrs/[code]/v/[versionNo]/page.tsx`, `apps/web/src/features/adrs/decision-summary.tsx`, `apps/web/src/features/adrs/options-table.tsx`
- [X] T043 [P] [US3] 버전 비교 화면: `apps/web/src/app/(shell)/adrs/[code]/compare/page.tsx`, `apps/web/src/features/adrs/adr-diff.tsx`
- [X] T044 [P] [US3] 인쇄본(워터마크·반출 기록): `apps/web/src/app/(print)/adrs/[code]/print/page.tsx`, `apps/web/src/features/adrs/adr-print.tsx`
- [X] T045 [US3] 기술 기준표 패널과 기준선 상세 항목에 "이 기술을 다룬 결정 N건" 링크: `apps/web/src/features/baselines/radar-board.tsx`, `apps/web/src/features/baselines/effective-items-table.tsx`, `apps/web/src/features/adrs/technology-decisions.tsx`

**Checkpoint**: MVP(US1~US3) — 쓰고, 예외 통제로 승인받고, 찾아 인용한다.

---

## Phase 6: User Story 4 - 결정을 폐기하거나 새 결정으로 대체한다 (Priority: P2)

**Goal**: 개정(결정 고정), 새 ADR로 대체, 대체 적용·전파, 폐기(FR-014~FR-017).

**Independent Test**: ADR-A를 대체하는 ADR-B 승인 시 A가 "대체됨 → B"가 되고 A를 근거로 쓴 산출물에 재검토 필요가 붙는다.

### Tests for User Story 4

- [X] T046 [P] [US4] 대체 순환·대상 검사 단위 테스트(자기·이미 대체·폐기·사슬 순환): `apps/api/src/modules/decisions/domain/supersede.spec.ts`
- [X] T047 [P] [US4] 결정 고정 단위 테스트(개정에서 결정 번호·이름 변경 거부, 다른 대안 수정 허용): `apps/api/src/modules/decisions/domain/decision-lock.spec.ts`
- [X] T048 [P] [US4] 통합 테스트: 개정 `decision-locked`, `supersede-draft`(복사 + supersedes), 대체 승인 시 대상 deprecated + `supersededByArtifactId` + 참조 산출물 재검토 필요 + `adr_superseded` 알림(한 트랜잭션), 동시 대체 시 나중 승인 409, 폐기 요청·승인, 감사(대체 적용): `apps/api/test/integration/decisions.int.spec.ts`

### Implementation for User Story 4

- [X] T049 [P] [US4] 대체·결정 고정 도메인(D7·D13): `apps/api/src/modules/decisions/domain/supersede.ts`, `apps/api/src/modules/decisions/domain/decision-lock.ts`
- [X] T050 [US4] 개정·대체 초안·승인 후크(대체 적용, `afterApproved`)·폐기 — data-model `Adr.supersededByArtifactId`: `apps/api/src/modules/decisions/application/adr-writer.ts`, `apps/api/src/modules/decisions/application/adr-review.ts`, `apps/api/src/modules/decisions/presentation/adrs.controller.ts`
- [X] T051 [US4] 화면: 개정·폐기 단추(공용 lifecycle-actions), 결정 고정 안내 + "새 ADR로 대체", 상태 표시(승인됨·대체됨 → ADR·폐기됨·제안): `apps/web/src/features/adrs/adr-editor.tsx`, `apps/web/src/features/adrs/adr-status-badge.tsx`, `apps/web/src/app/(shell)/adrs/[code]/page.tsx`

**Checkpoint**: 결정의 변화가 대체 사슬로 남는다.

---

## Phase 7: User Story 5 - 근거가 바뀌면 재검토한다 (Priority: P2)

**Goal**: 근거 원칙·기준선 개정·폐기 시 재검토 필요와 원인, 재검토 완료(FR-018).

**Independent Test**: 근거 기준선 v3 승인 → ADR에 재검토 필요·원인, 재검토 완료 후 사라짐.

- [X] T052 [P] [US5] 통합 테스트: 근거 원칙·기준선 개정·폐기 시 ADR 재검토 필요·원인 문구·할 일, 재검토 완료(같은 영역 아키텍트, 10자) 감사, 다른 영역 403: `apps/api/test/integration/decisions.int.spec.ts`
- [X] T053 [US5] 재검토 원인 계산과 `DELETE /adrs/{code}/versions/{n}/needs-review`: `apps/api/src/modules/decisions/application/adr-views.ts`, `apps/api/src/modules/decisions/application/adr-review.ts`, `apps/api/src/modules/decisions/presentation/adrs.controller.ts`
- [X] T054 [US5] 상세 화면 재검토 필요 패널(원인·재검토 완료): `apps/web/src/features/adrs/needs-review-panel.tsx`, `apps/web/src/app/(shell)/adrs/[code]/page.tsx`

---

## Phase 8: User Story 6 - 결정 그래프와 타임라인 (Priority: P3)

**Goal**: 관계 보기(대체 사슬·근거·같은 기술, 최대 50노드)와 시스템·기술 타임라인, 표 보기(FR-026~FR-028).

**Independent Test**: A ← B ← C 사슬에서 B의 관계 보기에 A·C·근거가 이어지고, 시스템 타임라인에 승인·대체가 순서대로 보인다.

- [X] T055 [P] [US6] 그래프 계산 단위 테스트(사슬 전부·근거·같은 기술 10건 제한·50노드 제한·볼 수 없는 노드 가림): `apps/api/src/modules/decisions/domain/graph.spec.ts`
- [X] T056 [P] [US6] 통합 테스트: `GET /adrs/{code}/graph`, `GET /adrs/timeline?systemId|technologyId`, 권한 가림: `apps/api/test/integration/decisions.int.spec.ts`
- [X] T057 [US6] 그래프·타임라인 서비스와 컨트롤러(D12): `apps/api/src/modules/decisions/domain/graph.ts`, `apps/api/src/modules/decisions/application/adr-graph.ts`, `apps/api/src/modules/decisions/presentation/adrs.controller.ts`
- [X] T058 [US6] 관계 보기 화면(SVG 3열 배치·노드 이동·표 보기 전환): `apps/web/src/app/(shell)/adrs/[code]/graph/page.tsx`, `apps/web/src/features/adrs/decision-graph.tsx`
- [X] T059 [P] [US6] 타임라인 화면(시스템·기술 선택, 시간순 사건, 표 보기): `apps/web/src/app/(shell)/adrs/timeline/page.tsx`, `apps/web/src/features/adrs/decision-timeline.tsx`

---

## Phase 9: User Story 7 - 내 할 일과 알림 (Priority: P3)

**Goal**: 검토 요청·반려·승인·제안 대기·대체됨·기준선 검토자 필요·재검토 필요(FR-029).

- [X] T060 [P] [US7] 통합 테스트: 각 할 일·알림 생성과 처리 후 정리: `apps/api/test/integration/decisions.int.spec.ts`
- [X] T061 [US7] 웹 할 일·알림 종류 이름·링크(`adr_*`), 감사 이력 행위 이름·색: `apps/web/src/messages/ko.json`, `apps/web/src/features/inbox/`, `apps/web/src/features/audit/`

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T062 [P] 시연·성능 데이터 스크립트(`seed:decisions demo`: 대체 사슬 A←B←C, 기준선 예외 ADR, 시스템 3개 / `seed:decisions perf`: 승인 ADR 1,000건·시스템 200개·대체 사슬 10단계·근거 20개)와 성능 확인(목록 필터·검색 2초 SC-003, 관계 보기 3초 SC-006 — 결과를 quickstart에 기록): `apps/api/scripts/seed-decisions.ts`, `apps/api/package.json`, `specs/004-architecture-decisions/quickstart.md`
- [X] T063 ADR 상태 전이 E2E: 작성 → 금지 기술 예외 → 기준선 검토자 포함 요청 → 전원 승인 → 영업 조회·인용, 수행팀 제안 → 넘겨받기, 개정 결정 고정 → 새 ADR로 대체 → 대체됨 표시, axe 라이트·다크: `apps/web/e2e/adrs.spec.ts`
- [X] T064 [P] 접근성 E2E 셸 목록에 `/adrs`, `/adrs/timeline` 추가: `apps/web/e2e/a11y.spec.ts`
- [X] T065 [P] 홈 화면에 ADR 진입(최근 승인 ADR·타임라인 바로가기): `apps/web/src/app/(shell)/page.tsx`
- [X] T066 ADR-0021을 Accepted로 바꾸고 색인을 갱신한다: `docs/adr/0021-adr-proposals-and-reviewer-requirements.md`, `docs/adr/README.md`
- [ ] T067 전체 회귀: `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm openapi:check`, drift 검사, `pnpm test:int`, `pnpm test:e2e`
- [X] T068 운영 DB에 기존 ADR 산출물이 있는지 읽기 전용으로 확인하고 결과를 기록한다(D15): `specs/004-architecture-decisions/quickstart.md`
- [X] T069 사용자에게 운영 마이그레이션 0019~0020 적용을 요청한다(사용자 작업)
- [ ] T070 quickstart 수동 시나리오 1~10 확인(사용자 작업): `specs/004-architecture-decisions/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → 스토리 phase(3~9) → Polish(10)
- US1 → US2(검토 대상이 있어야 함) → US3(승인본 조회). US4·US5는 US2 이후 독립. US6은 US4(대체 사슬) 이후, US7은 US2 이후.

### User Story Dependencies

| 스토리 | 의존 |
| --- | --- |
| US1 | Foundational |
| US2 | US1 |
| US3 | US2 |
| US4 | US2 |
| US5 | US2 |
| US6 | US4 |
| US7 | US2 |

### Within Each User Story

- 테스트 작성·실패 확인 → 도메인 → 저장소·서비스 → 컨트롤러·OpenAPI → 화면
- 같은 파일(`adrs.controller.ts`, `adr-writer.ts`, `decisions.int.spec.ts`)을 고치는 작업은 순서대로

### Parallel Opportunities

- Foundational 테스트 T005~T009, 웹 T017·T018
- US1 테스트 T020~T023, 도메인 T025~T027, 화면 T032
- US3 T041·T043·T044, US4 T046·T047·T049, US6 T055·T056·T059

## Parallel Example: User Story 1

```bash
# 테스트 동시 작성
Task: "T020 본문 스키마 단위 테스트 apps/api/src/modules/decisions/domain/adr-body.spec.ts"
Task: "T021 대안 번호 단위 테스트 apps/api/src/modules/decisions/domain/option-numbering.spec.ts"
Task: "T022 사전 검사 단위 테스트 apps/api/src/modules/decisions/domain/readiness.spec.ts"

# 도메인 동시 작성
Task: "T025 본문 도메인 apps/api/src/modules/decisions/domain/adr-body.ts"
Task: "T026 대안 번호 apps/api/src/modules/decisions/domain/option-numbering.ts"
Task: "T027 사전 검사 apps/api/src/modules/decisions/domain/readiness.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1~3)

1. Phase 1 Setup → Phase 2 Foundational(002·003 회귀 없음 확인)
2. Phase 3 US1 → Phase 4 US2 → Phase 5 US3
3. 확인: ADR을 쓰고(제안 포함), 기준선 예외 통제로 전원 승인받고, 목록·상세·기술별로 찾아 인용
4. 운영 마이그레이션 0019~0020 적용(사용자) 후 배포

### Incremental Delivery

각 스토리가 끝나면 `main` 위로 rebase해 fast-forward로 병합한다. 운영 DB 마이그레이션이 필요한 단계(Foundational, US1)는 사용자가
운영 마이그레이션을 적용한 뒤에만 `main`에 push한다. US4~US7은 각각 독립 배포할 수 있다. push마다 빠른 CI(약 4분)가 돌고, 브라우저
E2E는 매일 밤 또는 수동(e2e.yml)으로 돈다. 화면을 크게 바꾼 단계는 로컬 E2E를 돌린 뒤 push한다.
