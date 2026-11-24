---
description: "아키텍처 리뷰 관리 구현 작업 목록"
---

# Tasks: 아키텍처 리뷰 관리 (Architecture Reviews)

**Input**: `specs/005-architecture-reviews/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 도메인 규칙: 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패 포함)
- 리뷰 승인(헌장 IV 명시): E2E + axe(라이트·다크). E2E는 실제 메일·문자를 보내지 않는다(capture)
- 002 원칙·003 기준선·004 ADR 단위·통합·E2E는 회귀로 계속 통과해야 한다(검토 공통 모듈 변경)

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별 phase로 나눈다. 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다.
근거는 `research.md`의 R 번호로 적는다.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 다른 파일을 다루고 미완료 작업에 의존하지 않아 병렬 가능
- **[Story]**: US1~US8 (spec.md 사용자 스토리)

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

- [X] T001 ADR-0022(검토 공통 모듈의 단계 결재 확장)를 Proposed로 쓰고 색인에 더한다: `docs/adr/0022-sequential-approval-stages.md`, `docs/adr/README.md`
- [X] T002 [P] `gate-reviews` 모듈 뼈대(빈 모듈·index)와 앱 모듈 등록: `apps/api/src/modules/gate-reviews/gate-reviews.module.ts`, `apps/api/src/modules/gate-reviews/index.ts`, `apps/api/src/app.module.ts`
- [ ] T003 [P] 웹 메시지 네임스페이스 `reviews`와 사이드바 "리뷰" 그룹(목록), 리뷰 화면의 사이드바 주 버튼 "새 리뷰"(`prefix: '/reviews'`, 권한 `review.create`), 관리 메뉴 "리뷰 게이트": `apps/web/src/messages/ko.json`, `apps/web/src/app/(shell)/nav-items.ts`, `apps/web/src/app/(shell)/sidebar.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 모든 스토리가 기대는 검토 공통 단계 확장, 정책, 기준 데이터 테이블(contracts/kernel-changes.md)

**⚠️ CRITICAL**: 이 phase가 끝나기 전에는 스토리 작업을 시작하지 않는다.

### Tests

- [X] T004 [P] 단계 결재 도메인 단위 테스트(`currentStage`, 단계 방식 `outcomeOf`: 모든 단계 승인·어느 단계 반려, 단계 연속성·한 사람 한 단계 검증) — data-model `ArtifactReviewer.stage`: `apps/api/src/modules/reviews/domain/stages.spec.ts`
- [X] T005 [P] 정책 단위 테스트: 그 부문 영업 역할만 가진 사용자는 REV를 읽을 수 없고, 같은 부문 수행팀·아키텍트는 기존 규칙대로, 영업이면서 아키텍트인 사용자는 읽음(R8): `apps/api/src/shared/authz/policy.spec.ts`
- [X] T006 [P] 템플릿 도메인 단위 테스트(체크리스트 항목 번호 매김·지운 번호 재사용 안 함·1~50개, 결재선 1~5단계·order 1..n, 게이트 이름 고유) — data-model `ReviewGate.nextItemNo`·`ReviewChecklistVersion.items`·`ReviewApprovalLineVersion.stages`·`ReviewGate.name`: `apps/api/src/modules/gate-reviews/domain/templates.spec.ts`
- [X] T007 [P] 통합 테스트: 검토 공통 단계 방식(가짜 프로필로 요청 → 2단계 결재자는 1단계 전 결정 불가 409 `not-your-turn` → 1단계 승인 후 2단계 할 일 → 반려·재요청 시 초기화 → `extra` 전달 → 단계 방식에서 `removeReviewer` 거부 → 현재 단계 결재자 자격 상실 시 409 `stage-reviewer-ineligible`·요청자 재지정 필요 할 일 → 재지정 후 진행), `POST /artifacts` REV 생성 거부, 영업 REV 일반 API 403: `apps/api/test/integration/gate-reviews.int.spec.ts`(단계 방식은 리뷰 프로필로 검증 — 가짜 프로필 대신 실제 REV 흐름, 일반 산출물 생성 API는 없어 해당 없음)

### Implementation

- [X] T008 검토 공통 스키마·마이그레이션 `0021_review_stage` — data-model `ArtifactReviewer.stage`: `apps/api/prisma/schema/reviews.prisma`, `apps/api/prisma/migrations/0021_review_stage/migration.sql`
- [X] T009 검토 공통 단계 확장(R5): `ReviewProfile.approvalStages?`·`checkFinal?`·`afterApproved(…, extra)`, 단계별 후보(`stageCandidates`), 요청 `stages[{order,userId}]` 검증(422 `stage-unfilled`·`stage-reviewer-invalid`), `decide` 현재 단계 강제(409 `not-your-turn`)·`extra` 전달, 단계 방식에서 `removeReviewer` 금지, 자격 상실 감지(409 `stage-reviewer-ineligible` + `kinds.reviewerNeeded` 할 일), 승인 시 다음 단계 할 일(`kinds.stageTurn`), 처음 요청 시 1단계에만 할 일, `replaceStageReviewer`, 문제 코드 API·웹 등록: `apps/api/src/modules/reviews/domain/stages.ts`, `apps/api/src/modules/reviews/application/review-profile.ts`, `apps/api/src/modules/reviews/application/review-workflow.ts`, `apps/api/src/modules/reviews/infrastructure/prisma-review.repository.ts`, `apps/api/src/shared/problem/problem.ts`, `apps/api/src/shared/errors/domain-error.ts`, `apps/web/src/shared/lib/api/problem.ts`
- [X] T010 정책 `canRead` REV 영업 좁힘(R8), 일반 산출물 API의 REV 생성 차단, `users/get-me` 권한 이름 `review.create`·`review.gate.manage`·`review.template.edit`: `apps/api/src/shared/authz/policy.ts`, `apps/api/src/modules/artifacts/presentation/artifacts.controller.ts`, `apps/api/src/modules/users/application/get-me.query.ts`
- [X] T011 리뷰 스키마·마이그레이션 `0022_gate_reviews` — data-model `ReviewGate`·`ReviewChecklistVersion`·`ReviewApprovalLineVersion`·`ReviewCycle`·`Review`·`ReviewFinding`·`ReviewFindingEvent`(전 필드; 특히 `ReviewChecklistVersion.versionNo`·`ReviewApprovalLineVersion.versionNo`의 게이트별 고유, `Review.artifactId` PK·FK, `ReviewCycle.systemId` FK)와 `Review.cycleId`+`Review.gateId` 부분 고유(`Review.discardedAt IS NULL`), `ReviewCycle.name` 시스템별 대소문자 무시 고유, `ReviewGroundItem`: `apps/api/prisma/schema/gate-reviews.prisma`, `apps/api/prisma/migrations/0022_gate_reviews/migration.sql`
- [X] T012 템플릿 도메인(R4): 게이트(이름·순서·건너뛸 수 있음·사용 여부), 체크리스트 항목 번호·검증, 결재선 단계 검증 — data-model `ReviewGate.name`·`ReviewGate.description`·`ReviewGate.sortOrder`·`ReviewGate.skippable`·`ReviewGate.active`·`ReviewGate.nextItemNo`·`ReviewChecklistVersion.items`·`ReviewApprovalLineVersion.stages`(게이트는 삭제 없음, 사용 중지만): `apps/api/src/modules/gate-reviews/domain/templates.ts`
- [X] T013 게이트·템플릿 저장소와 응용 서비스(현재 버전 조회, 버전 발행 — data-model `ReviewChecklistVersion.versionNo`·`ReviewApprovalLineVersion.versionNo`, 감사 `review_gate.*`·`review_checklist.published`·`review_approval_line.published`), 템플릿 근거 인용 고정(승인 버전만, 기준선 항목은 `BaselineConformance.resolveItem`): `apps/api/src/modules/gate-reviews/infrastructure/prisma-gate.repository.ts`, `apps/api/src/modules/gate-reviews/application/gates.service.ts`
- [X] T014 기본 게이트·템플릿 시드(`seed:reviews`: 착수·설계·오픈 전, 게이트마다 4~6항목, 결재선 1단계 TA·2단계 영역 무관, 멱등)(R15): `apps/api/scripts/seed-reviews.ts`, `apps/api/package.json`
- [X] T015 OpenAPI 생성·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T016 002·003·004 회귀(단위·통합·E2E)를 돌려 단계 확장·정책 변경이 원칙·기준선·ADR 동작을 바꾸지 않았는지 확인한다

**Checkpoint**: 단계 결재가 공통 모듈에서 동작하고, 기준 데이터가 준비되며, 기존 기능 회귀가 없다.

---

## Phase 3: User Story 1 - 시스템의 게이트 리뷰를 요청한다 (Priority: P1) 🎯 MVP

**Goal**: 시스템·회차·게이트로 리뷰 초안을 만들고 설계 요약·기술·근거·첨부를 쓴다(FR-006~FR-011, FR-006a).

**Independent Test**: 금융 수행팀으로 리뷰 초안을 만들고 설계 요약·기술 2개·근거 2개를 넣은 뒤 다시 열어 그대로이고, ID가 `REV-NNNN`이며
설계 게이트 체크리스트 항목이 붙어 있다.

### Tests for User Story 1

- [X] T017 [P] [US1] `rev@1` 본문 단위 테스트(링크 http/https, 길이 제한, 응답 itemNo 집합 = 템플릿 항목 집합) — data-model `rev@1.summary`·`rev@1.technologyIds`·`rev@1.links`·`rev@1.answers`·`rev@1.templates`: `apps/api/src/modules/gate-reviews/domain/rev-body.spec.ts`
- [X] T018 [P] [US1] 앞 게이트 판정 단위 테스트(같은 회차·건너뛸 수 있음 제외·통과/조건부 통과만 인정·순서 변경 반영): `apps/api/src/modules/gate-reviews/domain/gate-order.spec.ts`
- [X] T019 [P] [US1] 통합 테스트: 리뷰 생성(새 회차 포함, 템플릿 버전 고정), 409 `review-exists`, 사용 중지 시스템·게이트·종료 회차 거부, 다른 부문 수행팀 403, 영업·공통개발 생성 불가, 회차 조회는 다른 부문 사용자 403·영업은 결재 요청 이후 회차만, 회차 이름 변경·종료는 부문 아키텍트·관리자만(수행팀 403), 초안 저장 `If-Match` 충돌, 근거 고정(원칙·기준선 항목·ADR), 시스템 ADR 근거 후보 우선: `apps/api/test/integration/gate-reviews.int.spec.ts`

### Implementation for User Story 1

- [X] T020 [P] [US1] `rev@1` zod 본문과 템플릿 맞춤 함수(`alignAnswers`) — data-model `rev@1.summary`·`rev@1.technologyIds`·`rev@1.links`·`rev@1.templates`·`rev@1.answers`(R2): `apps/api/src/modules/gate-reviews/domain/rev-body.ts`
- [X] T021 [P] [US1] 앞 게이트 판정 도메인(R13) — data-model `ReviewGate.sortOrder`·`ReviewGate.skippable`·`Review.result`: `apps/api/src/modules/gate-reviews/domain/gate-order.ts`
- [X] T022 [US1] 회차 서비스(생성·목록·이름/기간 변경·종료, 감사 `review_cycle.*`) — data-model `ReviewCycle.systemId`·`ReviewCycle.name`·`ReviewCycle.startsOn`·`ReviewCycle.endsOn`·`ReviewCycle.status`(조회는 시스템 부문 권한자·관리자·감사자, 영업은 결재 요청 이후 리뷰가 있는 회차만, 시스템 병합 시 겹치는 이름은 "이름 (원래 시스템)"으로 표시): `apps/api/src/modules/gate-reviews/application/cycles.service.ts`
- [X] T023 [US1] 리뷰 저장소와 작성 서비스(생성: 커널 산출물 REV + 부문 = 시스템 소속 부문 + `review` 행, 저장: 본문·근거 커널 참조·`ReviewGroundItem`, 기본 제목 "시스템 · 게이트") — data-model `Review.artifactId`·`Review.systemId`·`Review.cycleId`·`Review.gateId`·`Review.nextFindingNo`, 본문 data-model `rev@1.summary`·`rev@1.technologyIds`·`rev@1.links`·`rev@1.templates`·`rev@1.answers`(R2·R3·R10): `apps/api/src/modules/gate-reviews/infrastructure/prisma-review.repository.ts`, `apps/api/src/modules/gate-reviews/application/review-writer.ts`
- [X] T024 [US1] 리뷰·회차 컨트롤러와 DTO(`POST /reviews`, `GET·PUT /reviews/{code}/versions/{versionNo}`, `/systems/{id}/review-cycles`, `PATCH /review-cycles/{id}`): `apps/api/src/modules/gate-reviews/presentation/reviews.controller.ts`, `apps/api/src/modules/gate-reviews/presentation/cycles.controller.ts`, `apps/api/src/modules/gate-reviews/presentation/dto/review.dto.ts`
- [X] T025 [US1] OpenAPI·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T026 [US1] 새 리뷰 화면(시스템 콤보박스 → 회차 고르기/새로 만들기 → 게이트 고르기, 이미 있으면 기존 리뷰 안내): `apps/web/src/app/(shell)/reviews/new/page.tsx`, `apps/web/src/features/reviews/new-review-form.tsx`
- [ ] T027 [US1] 리뷰 편집기(설계 요약 마크다운, 주요 사용 기술, 근거 선택기(시스템 ADR 맨 위), 첨부 링크, 자동 저장·충돌 대화상자 공용 사용): `apps/web/src/app/(shell)/reviews/[code]/edit/page.tsx`, `apps/web/src/features/reviews/review-editor.tsx`, `apps/web/src/features/reviews/review-grounds-picker.tsx`, `apps/web/src/features/reviews/link-list-editor.tsx`

**Checkpoint**: 리뷰 초안을 만들고 쓸 수 있다.

---

## Phase 4: User Story 2 - 체크리스트에 응답한다 (Priority: P1)

**Goal**: 항목별 응답 규칙과 사전 검사(FR-012~FR-015).

**Independent Test**: 필수 항목 미응답·설명 없는 미충족이면 사전 검사가 막고, 모두 채우면 통과한다.

### Tests for User Story 2

- [X] T028 [P] [US2] 체크리스트 응답 규칙·사전 검사 단위 테스트(미충족·해당 없음 설명 필수, 증빙 필요 항목 충족 시 증빙 ≥1, 필수 미응답, 앞 게이트, 경고: 근거 0·기술 0·미충족 있음): `apps/api/src/modules/gate-reviews/domain/readiness.spec.ts`
- [X] T029 [P] [US2] 통합 테스트: `GET /reviews/{code}/readiness`(problems·warnings·기준선 conflicts), 응답 저장 422 검증: `apps/api/test/integration/gate-reviews.int.spec.ts`

### Implementation for User Story 2

- [X] T030 [US2] 응답 규칙·사전 검사 도메인과 응답 요약 — data-model `rev@1.answers`·`ReviewChecklistVersion.items`(required·evidenceRequired): `apps/api/src/modules/gate-reviews/domain/readiness.ts`
- [X] T031 [US2] 사전 검사 서비스·엔드포인트(기준선 대비는 `BaselineConformance.check`, 시스템 부문)(R9): `apps/api/src/modules/gate-reviews/application/review-readiness.ts`, `apps/api/src/modules/gate-reviews/presentation/reviews.controller.ts`
- [ ] T032 [US2] 체크리스트 응답 표(항목별 질문·근거 인용·필수·증빙 표시, 충족/미충족/해당 없음 키보드 선택, 설명·증빙 링크, 응답 요약 막대)와 사전 검사 패널(막는 문제·경고·기준선 어긋남): `apps/web/src/features/reviews/checklist-answers.tsx`, `apps/web/src/features/reviews/readiness-panel.tsx`

**Checkpoint**: 체크리스트에 응답하고 요청 가능 여부를 확인한다.

---

## Phase 5: User Story 3 - 단계별 순차 결재 (Priority: P1)

**Goal**: 결재선 단계마다 결재자 지정, 순서대로 결재, 마지막 단계 결과(FR-016~FR-021).

**Independent Test**: 2단계 결재선에서 1단계 승인 전 2단계 할 일 없음 → 1단계 승인 후 생김 → 조건부 통과로 승인·잠김, 1단계 반려 시
요청자에게 돌아감.

### Tests for User Story 3

- [X] T033 [P] [US3] 결과 규칙 단위 테스트(conditional은 열린 지적사항 ≥1, 열린 high면 pass 불가) — data-model `Review.result`·`ReviewFinding.severity`·`ReviewFinding.status`: `apps/api/src/modules/gate-reviews/domain/result.spec.ts`
- [X] T034 [P] [US3] 통합 테스트: 단계 후보(영역·시스템 부문·요청자·편집자 제외), 요청 → 1단계 → 2단계 결과 승인, 결과 누락·`result-invalid`, 반려 후 재요청 1단계부터, 철회, 차례 전 단계 재지정·자격 상실 재지정, 앞 게이트 미통과 요청 거부, 근거가 그 사이 대체·폐기되면 요청·단계 승인 422 `grounds-retired`(FR-019a), 결재 단계·결과 감사 행위(`rev.review_requested`·`rev.review_decided`·`rev.result_recorded`) 기록: `apps/api/test/integration/gate-reviews.int.spec.ts`

### Implementation for User Story 3

- [X] T035 [US3] 결과 도메인 — data-model `Review.result`(R6): `apps/api/src/modules/gate-reviews/domain/result.ts`
- [X] T036 [US3] 리뷰 검토 프로필 등록: `approvalStages`(고정된 결재선 틀 버전, 단계 요건 = 영역 + 시스템 부문 아키텍트), `checkReady`(사전 검사), `checkFinal`(결과), `afterApproved`(`Review.result`·`Review.resultAt` 기록), `beforeApproved`·`checkReady`에서 근거 대체·폐기 확인(FR-019a, 422 `grounds-retired`), 할 일 종류 `review.*`, 링크 `/reviews/{code}` — data-model `Review.result`·`Review.resultAt`(R5·R6·R14): `apps/api/src/modules/gate-reviews/application/review-profile.ts`
- [X] T037 [US3] 결재 경로(stage-candidates, review-request POST·DELETE, stages/{order}/reviewer PUT, decisions)를 검토 공통 워크플로에 연결: `apps/api/src/modules/gate-reviews/presentation/reviews.controller.ts`
- [X] T038 [US3] OpenAPI·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T039 [US3] 단계별 결재자 지정 대화상자(단계마다 후보, 같은 사람 중복 방지), 결재 진행 레일(단계 이름·결재자·결정·시각, 현재 단계 강조 애니메이션), 결정 패널(현재 단계만 단추, 마지막 단계 결과 선택 통과/조건부 통과), 재지정·철회: `apps/web/src/features/reviews/stage-request-dialog.tsx`, `apps/web/src/features/reviews/approval-rail.tsx`, `apps/web/src/features/reviews/stage-decision-panel.tsx`

**Checkpoint**: 리뷰가 순차 결재로 통과·조건부 통과·반려된다.

---

## Phase 6: User Story 4 - 지적사항을 남기고 조치를 추적한다 (Priority: P2)

**Goal**: 지적사항 생성·조치·종결·수용, 자동 통과, 기준선 어긋남 후보(FR-022~FR-026).

**Independent Test**: 지적사항 2건과 조건부 통과 → 1건 종결은 유지, 2건 종결 시 결과·게이트 현황이 통과로 바뀐다.

### Tests for User Story 4

- [X] T040 [P] [US4] 지적사항 전이 단위 테스트(열림 → 조치함(≥10자) → 종결·다시 열기(사유)·수용(사유, 결재자만), 권한별 허용 동작) — data-model `ReviewFinding.status`·`ReviewFindingEvent.kind`·`ReviewFindingEvent.note`: `apps/api/src/modules/gate-reviews/domain/finding.spec.ts`
- [X] T041 [P] [US4] 통합 테스트: 결재자만 생성(초안·반려 상태 불가), 번호 `F-n`, 볼 수 없는 담당자 422, 조치함·종결·수용, 마지막 종결 시 자동 통과와 감사·알림이 한 트랜잭션(SC-006), 재리뷰 후 열린 지적사항 유지, 기준선 후보 → high 지적사항, 대체·폐기 버전 근거 거부, 감사 행위(`review_finding.*`·`review.result_auto_passed`) 기록: `apps/api/test/integration/gate-reviews.int.spec.ts`

### Implementation for User Story 4

- [X] T042 [US4] 지적사항 도메인 — data-model `ReviewFinding.title`·`ReviewFinding.body`·`ReviewFinding.severity`·`ReviewFinding.grounds`(승인 — 대체·폐기 아닌 — 버전만, 헌장)·`ReviewFinding.checklistItemNos`·`ReviewFinding.assigneeId`·`ReviewFinding.dueOn`·`ReviewFinding.status`(R7): `apps/api/src/modules/gate-reviews/domain/finding.ts`
- [X] T043 [US4] 지적사항 저장소·서비스(생성·수정·전이·이력, 자동 통과 `review.result_auto_passed`, 할 일·알림 `review.finding_*`·`review.auto_passed`) — data-model `ReviewFinding.no`·`Review.nextFindingNo`·`ReviewFindingEvent.kind`·`ReviewFindingEvent.actorId`·`ReviewFindingEvent.note`·`ReviewFindingEvent.evidence`·`ReviewFindingEvent.at`(R6·R7): `apps/api/src/modules/gate-reviews/infrastructure/prisma-finding.repository.ts`, `apps/api/src/modules/gate-reviews/application/findings.service.ts`
- [X] T044 [US4] 지적사항 컨트롤러(`/reviews/{code}/findings`, `/{no}`, `/{no}/transitions`): `apps/api/src/modules/gate-reviews/presentation/findings.controller.ts`
- [X] T045 [US4] OpenAPI·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T046 [US4] 지적사항 패널(상태별 묶음, 심각도 표시, 기한·초과, 이력 타임라인)·폼(근거·체크리스트 항목·담당자·기한)·조치 대화상자, 기준선 어긋남 후보 → 지적사항 만들기: `apps/web/src/features/reviews/findings-panel.tsx`, `apps/web/src/features/reviews/finding-form.tsx`, `apps/web/src/features/reviews/finding-action-dialog.tsx`

**Checkpoint**: 조건부 통과가 지적사항 종결로 통과가 된다.

---

## Phase 7: User Story 5 - 리뷰와 시스템 게이트 현황을 찾아본다 (Priority: P2)

**Goal**: 목록·상세·영업 진행 응답·회차별 게이트 현황·인용·⌘K·버전 비교·반출(FR-030~FR-035, FR-038).

**Independent Test**: 착수 통과·설계 결재 중(1/2)·오픈 전 미요청이 게이트 현황과 목록 필터에 그대로 보이고, 영업에게는 본문·응답·지적 내용이
보이지 않는다.

### Tests for User Story 5

- [X] T047 [P] [US5] 통합 테스트: 목록 필터(상태·결과·부문·시스템·회차·게이트·재검토 필요·열린 지적사항)·검색·페이지, 영업 목록·상세는 `ReviewProgress` 모양만(본문·응답·지적 내용·댓글 키 없음)·작성 중 리뷰 없음(SC-007), 게이트 현황 상태 계산(`waiting_previous` 포함), 버전 주소·비교, 반출 감사, ⌘K(영업은 ID·제목만): `apps/api/test/integration/gate-reviews.int.spec.ts`

### Implementation for User Story 5

- [X] T048 [US5] 조회 서비스: 목록(커널 + `review` 조인, 결재 진행 계산), 상세(`ReviewDetail`), 영업 진행 응답(`ReviewProgress`), 회차 게이트 현황, 버전 비교(설계 요약·응답·근거·기술)(R8·R13): `apps/api/src/modules/gate-reviews/application/review-queries.ts`, `apps/api/src/modules/gate-reviews/application/review-views.ts`
- [X] T049 [US5] 컨트롤러 경로(`GET /reviews`, `GET /reviews/{code}`, `/compare`, `/export`, `/review-cycles/{id}/gates`)와 반출 감사(FR-038): `apps/api/src/modules/gate-reviews/presentation/reviews.controller.ts`, `apps/api/src/modules/gate-reviews/application/review-exports.ts`
- [X] T050 [US5] ⌘K에 REV(볼 수 있는 리뷰, 영업은 결재 요청 이후 ID·제목만): `apps/api/src/modules/search/application/search.query.ts`
- [X] T051 [US5] OpenAPI·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T052 [US5] 리뷰 목록 화면(한 줄 툴바 필터, 결재 진행 n/m·결과·열린 지적사항 수 열, 화면 높이 맞춤 행·스켈레톤·`ListFooter` — `docs/guides/loading-states.md`): `apps/web/src/app/(shell)/reviews/page.tsx`, `apps/web/src/features/reviews/review-list.tsx`, `apps/web/src/features/reviews/review-filters.ts`
- [ ] T053 [US5] 리뷰 상세 화면(맨 위 상태·결과·결재 진행 레일·재검토 필요, 설계 요약·기술·근거·첨부, 체크리스트 응답 요약·항목, 지적사항, 버전 이력, 댓글, 인용 복사 `REV-…@vN`·`F-n`), 영업용 진행 화면, 버전 주소·비교: `apps/web/src/app/(shell)/reviews/[code]/page.tsx`, `apps/web/src/app/(shell)/reviews/[code]/v/[versionNo]/page.tsx`, `apps/web/src/app/(shell)/reviews/[code]/compare/page.tsx`, `apps/web/src/features/reviews/review-detail.tsx`, `apps/web/src/features/reviews/review-progress-view.tsx`
- [ ] T054 [US5] 시스템 게이트 현황 화면(회차 선택, 게이트를 진행 레일 그래픽으로 — 통과·조건부·결재 중 n/m·앞 게이트 대기·미요청, 열린 지적사항 수, 누르면 리뷰로), ADR 타임라인·시스템 콤보박스에서 이동: `apps/web/src/app/(shell)/systems/[id]/reviews/page.tsx`, `apps/web/src/features/reviews/gate-progress.tsx`
- [ ] T055 [P] [US5] 인쇄 화면(요청 내용·체크리스트 응답·결재 기록·지적사항, 워터마크): `apps/web/src/app/(print)/reviews/[code]/print/page.tsx`

**Checkpoint**: MVP(US1~US5) — 요청하고, 응답하고, 순차 결재로 통과시키고, 지적사항을 닫고, 현황을 본다.

---

## Phase 8: User Story 7 - 게이트·체크리스트·결재선 틀 관리 (Priority: P2)

**Goal**: 관리자·아키텍트가 기준 데이터를 관리한다(FR-001~FR-005).

**Independent Test**: 게이트 추가 → 체크리스트 3항목·결재선 2단계 발행 → 새 리뷰에 붙고 기존 리뷰는 그대로, 리뷰가 있는 게이트는 사용 중지만.

### Tests for User Story 7

- [X] T056 [P] [US7] 통합 테스트: 게이트 만들기·고치기·순서 변경·사용 중지(관리자만, 아키텍트 403), 삭제 경로 없음(사용 중지된 게이트는 새 리뷰 불가·현황에서 빠짐·기존 리뷰 유지), 체크리스트·결재선 발행(관리자·아키텍트, 수행팀 403), 근거 인용 고정, 기존 리뷰 영향 없음, 감사: `apps/api/test/integration/gate-reviews.int.spec.ts`

### Implementation for User Story 7

- [X] T057 [US7] 게이트·템플릿 컨트롤러(`/review-gates`, `/order`, `/{id}` PATCH(삭제 없음), `/{id}/checklist`, `/{id}/approval-line`): `apps/api/src/modules/gate-reviews/presentation/gates.controller.ts`
- [X] T058 [US7] OpenAPI·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T059 [US7] 관리 화면(게이트 목록 끌어서 순서·건너뛸 수 있음·사용 여부, 게이트별 체크리스트 편집기(항목 추가·순서·근거 인용)와 결재선 틀 편집기, 버전 표시): `apps/web/src/app/(shell)/admin/review-gates/page.tsx`, `apps/web/src/features/reviews/admin/gate-table.tsx`, `apps/web/src/features/reviews/admin/checklist-editor.tsx`, `apps/web/src/features/reviews/admin/approval-line-editor.tsx`

**Checkpoint**: 기준 데이터를 화면에서 관리한다.

---

## Phase 9: User Story 6 - 근거가 바뀌면 재검토 필요를 받는다 (Priority: P3)

**Goal**: 재검토 필요·재검토 완료·재리뷰·폐기·템플릿 근거 변경 할 일(FR-027~FR-029).

**Independent Test**: 인용한 기준선 v3 승인 → 리뷰에 재검토 필요·원인, 재검토 완료로 해제, 재리뷰 승인 시 이전 승인본 대체됨.

### Tests for User Story 6

- [X] T060 [P] [US6] 통합 테스트: 근거(원칙·기준선·ADR) 개정 승인 → 재검토 필요(SC-008), 재검토 완료(부문 아키텍트, 10자 이상), 재리뷰(최신 템플릿 맞춤·새 항목 미응답) 승인 시 이전 대체됨·게이트 현황 갱신, 미승인 폐기 후 같은 (회차, 게이트) 재생성, 템플릿 근거 변경 시 관리자 할 일: `apps/api/test/integration/gate-reviews.int.spec.ts`

### Implementation for User Story 6

- [X] T061 [US6] 재리뷰(`POST /reviews/{code}/revision`: 커널 `revise` + `alignAnswers`), 폐기(`/discard`: 커널 폐기 + `Review.discardedAt`), 재검토 완료(`/review-completion`) — data-model `Review.discardedAt`(R12): `apps/api/src/modules/gate-reviews/application/review-writer.ts`, `apps/api/src/modules/gate-reviews/presentation/reviews.controller.ts`
- [X] T062 [US6] 템플릿 근거 변경 구독(`artifact.version_approved`·`artifact.deprecated` → 현재 템플릿에 인용 있으면 `review.template_ground_changed` 관리자 할 일)(R10): `apps/api/src/modules/gate-reviews/application/template-grounds.listener.ts`
- [ ] T063 [US6] 웹: 재검토 필요 패널(공용 `needs-review-panel`, area `reviews`), 재리뷰·폐기 동작, 템플릿 항목 "근거 변경" 표시: `apps/web/src/shared/review/review-area.ts`, `apps/web/src/features/reviews/review-actions.tsx`

**Checkpoint**: 근거 변경이 리뷰에 반영된다.

---

## Phase 10: User Story 8 - 내 할 일과 알림 (Priority: P3)

**Goal**: 결재 차례·반려·승인·결재자 재지정 필요·지적사항 배정·기한 임박/초과·조치 확인·다시 열림·재검토 필요(FR-036).

**Independent Test**: 1단계 승인 직후 2단계 결재자에게, 지적사항 배정 시 담당자에게, 조치함 시 지적자에게 할 일·알림이 생긴다.

- [X] T064 [P] [US8] 통합 테스트: 할 일·알림 생성과 처리 후 정리, 기한 cron(3일 전 1회·두 번 호출해도 1건, CRON_SECRET 없으면 401), 기한 지난 지적사항 할 일 `dueAt`: `apps/api/test/integration/gate-reviews.int.spec.ts`
- [X] T065 [US8] 기한 cron(`/internal/cron/finding-deadlines`, `ReviewFinding.remindedAt` 멱등, 담당자 할 일 `dueAt` = 기한) — data-model `ReviewFinding.dueOn`·`ReviewFinding.remindedAt`(R11): `apps/api/src/modules/gate-reviews/application/finding-deadlines.ts`, `apps/api/src/modules/gate-reviews/presentation/cron.controller.ts`, `apps/api/vercel.json`
- [ ] T066 [US8] 웹 할 일·알림 종류 이름·아이콘·링크(`review.*`), 감사 이력 행위 이름·색: `apps/web/src/messages/ko.json`, `apps/web/src/features/inbox/`, `apps/web/src/features/audit/`

---

## Phase 11: Polish & Cross-Cutting Concerns

- [ ] T067 [P] 시연·성능 데이터(`seed:reviews demo`: 회차·게이트별 리뷰·지적사항 / `seed:reviews perf 1000 200`: 리뷰 1,000·시스템 200·지적사항 5,000)와 성능 확인(목록·게이트 현황 2초 SC-003 — 결과를 quickstart에 기록): `apps/api/scripts/seed-reviews.ts`, `specs/005-architecture-reviews/quickstart.md`
- [ ] T068 리뷰 승인 E2E: 수행팀 요청 → 체크리스트 응답 → 2단계 지정 → 1단계 승인 → 2단계 지적사항(기준선 후보)·조건부 통과 → 조치함 → 종결 → 자동 통과, 영업은 진행만, axe 라이트·다크: `apps/web/e2e/reviews.spec.ts`
- [ ] T069 [P] 접근성 E2E 셸 목록에 `/reviews`, 시스템 게이트 현황, `/admin/review-gates` 추가: `apps/web/e2e/a11y.spec.ts`
- [ ] T070 [P] 홈 화면에 리뷰 진입(내 결재 차례·기한 임박 지적사항, 거버넌스 보드의 REV 행 OPEN): `apps/web/src/app/(shell)/page.tsx`
- [ ] T071 [P] 헤더 이미지 키 추가(reviews, reviewNew, reviewDetail, reviewEdit, systemGates, reviewGates): `apps/web/src/shared/ui/hero-images.ts`
- [ ] T072 ADR-0022를 Accepted로 바꾸고 색인을 갱신한다: `docs/adr/0022-sequential-approval-stages.md`, `docs/adr/README.md`
- [ ] T073 운영 반영: 사용자가 `0021`·`0022` 마이그레이션을 적용하고 `seed:reviews`를 실행한 뒤 배포, quickstart에 기록: `specs/005-architecture-reviews/quickstart.md`
- [ ] T074 전체 회귀(단위·통합·E2E): 002~005
- [ ] T075 quickstart 수동 시나리오 1~10 확인(사용자 작업): `specs/005-architecture-reviews/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → 스토리 phase들 → Polish
- US1 → US2(체크리스트는 리뷰 본문 위) → US3(결재는 사전 검사 위) → US4(지적사항은 결재자·결과 위) → US5(조회는 결재·지적사항 데이터 위)
- US7(관리 화면)은 Foundational 시드로 대체 가능하므로 US1 뒤 아무 때나, US6·US8은 US3 뒤
- Phase 8이 US7, Phase 9가 US6인 것은 우선순위 순서(US7 P2, US6 P3)를 따른 것이다

### Within Each User Story

- 테스트 먼저(실패 확인) → 도메인 → 저장소·서비스 → 컨트롤러 → OpenAPI 재생성 → 웹

### Parallel Opportunities

- Foundational 테스트 T004~T007은 서로 다른 파일이라 함께 쓴다
- 각 스토리의 [P] 단위 테스트와 도메인 파일(T017·T018·T020·T021 등)은 함께 진행
- 통합 테스트는 한 파일(`gate-reviews.int.spec.ts`)에 describe를 나눠 쓰므로 스토리 안에서는 순서대로
- 웹 인쇄(T055), 헤더 이미지(T071), 홈(T070)은 다른 작업과 병렬

## Parallel Example: User Story 1

```text
T017 rev-body.spec.ts  ┐
T018 gate-order.spec.ts├─ 함께
T020 rev-body.ts       │
T021 gate-order.ts     ┘
→ T022 cycles → T023 writer → T024 controller → T025 openapi → T026·T027 웹
```

## Implementation Strategy

### MVP First

1. Setup + Foundational(단계 결재 확장·정책·기준 데이터·시드, 회귀 확인)
2. US1 → US2 → US3: 요청·응답·순차 결재까지 되면 리뷰를 실제로 돌릴 수 있다
3. US4 → US5: 지적사항·조회까지가 MVP(체크포인트 Phase 7)

### Incremental Delivery

- 스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward 병합한다(사용자 커밋 규칙)
- 마이그레이션이 든 단계(Foundational)는 사용자가 운영에 적용한 뒤에만 `main`에 push한다
- 이후 US7(관리 화면) → US6(재검토) → US8(할 일·cron) → Polish
