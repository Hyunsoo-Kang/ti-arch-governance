---
description: "AI가 구성하는 권고 결과 화면(A2UI) 구현 작업 목록"
---

# Tasks: AI가 구성하는 권고 결과 화면 (A2UI Advice Surface)

**Input**: `specs/009-a2ui-advice-surface/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 IV에 따라 필수. 검사기·기본 배치·화면 변환은 단위, 배치 흐름은 각본 모델 통합, 화면은 E2E + axe. 007·008 회귀 유지.

필드 제약은 `data-model.md`의 `Entity.field`, 카탈로그 규칙은 `contracts/governance-catalog.md`를 따른다.

## Phase 1: Setup

- [X] T001 ADR-0026 "권고 결과 화면은 A2UI v1.0 + 자체 렌더러 + 거버넌스 카탈로그"(research R2 평가·재검토 조건)와 ADR 목록: `docs/adr/0026-a2ui-advice-surface.md`, `docs/adr/README.md`
- [X] T002 [P] 웹 메시지 `advisor.surface` 네임스페이스(구획 기본 제목·보기 전환·나머지 항목·버튼 문구): `apps/web/src/messages/ko.json`

## Phase 2: Foundational (계약 먼저)

- [X] T003 Prisma·마이그레이션 `0028_advice_surface`: `AiAdviceSurface` 전체 필드(data-model `AiAdviceSurface.components`·`AiAdviceSurface.fallback`·`AiAdviceSurface.fallbackReason`·`AiAdviceSurface.componentCount`·`AiAdviceSurface.dropped`), CHECK, `AiSettings.layoutEnabled`: `apps/api/prisma/schema/advisor.prisma`, `apps/api/prisma/migrations/0028_advice_surface/migration.sql`
- [X] T004 카탈로그 상수(컴포넌트·속성·구역 제약·ActionName·Label 규칙·한도·사유): `apps/api/src/modules/advisor/domain/surface/catalog.ts`
- [X] T005 화면 DTO(컴포넌트 종류별 DTO oneOf, 메시지 3종, AdviceSurfaceData) + 권고 조회 DTO에 `surface`, 설정 `layoutEnabled`, 지표 `layout` 묶음 → openapi·api-client 재생성: `apps/api/src/modules/advisor/presentation/dto/surface.dto.ts`, `apps/api/src/modules/advisor/presentation/dto/advisor.dto.ts`, `packages/api-client/`

## Phase 3: US1 + US2 AI 배치와 검증 (P1) 🎯 MVP

- [X] T006 [P] [US2] 검사기 단위 테스트(사유별 하나 이상, 모든 주장 정확히 한 번, root 없음·빈 배치 → fallback, 한도): `apps/api/src/modules/advisor/domain/surface/sanitize.spec.ts`
- [X] T007 [P] [US1] 기본 배치·화면 데이터·forViewer 단위 테스트: `apps/api/src/modules/advisor/domain/surface/default-layout.spec.ts`, `view.spec.ts`
- [X] T008 [US2] `sanitizeLayout`: `apps/api/src/modules/advisor/domain/surface/sanitize.ts`
- [X] T009 [US1] `defaultLayout`, `surfaceData`, `forViewer`, `surfaceMessages`: `apps/api/src/modules/advisor/domain/surface/default-layout.ts`, `view.ts`
- [X] T010 [US1] 배치 지시문 `LAYOUT_INSTRUCTIONS`(l1) + layout-runner(submit_layout, 20초, 검사·저장·감사 `advisor.layout`) + 권고 완료 뒤 호출(실패해도 권고 완료): `apps/api/src/modules/advisor/application/prompts.ts`, `layout-runner.ts`, `agent-runner.ts`
- [X] T011 [US1] 각본 `submit_layout`(default: 기술 중심이면 판정표 먼저 / bad-layout / layout-down): `apps/api/src/modules/advisor/infrastructure/scripted-scenarios.ts`
- [X] T012 [US1] 권고 조회에 `surface`(저장 배치 또는 기본·legacy, 보는 사람 권한으로 버튼 거름): `apps/api/src/modules/advisor/application/request.queries.ts`
- [X] T013 [US2] 통합 테스트: 배치 저장·dropped 사유별·fallback(empty·invalid·provider_error)·SC-002/003·영업 결과 수준·009 전 권고 legacy·감사: `apps/api/test/integration/advice-surface.int.spec.ts`
- [X] T014 [P] [US1] 웹 A2UI 상태(메시지 → 인접 목록·경로 해석·트리) 단위 테스트와 구현: `apps/web/src/features/advisor/surface/a2ui.ts`, `a2ui.spec.ts`
- [X] T015 [US1] 자체 렌더러와 카탈로그 컴포넌트(Section·Summary·ScopeNote·VerifiedDial·ClaimList·TechVerdictTable·AlternativesCompare·DecisionList·SimilarList·RiskTable·Highlight·ActionBar·Button·Tabs·Row·Column·Divider·RemainingClaims), 움직임·토큰·접근성: `apps/web/src/features/advisor/surface/`
- [X] T016 [US1] 결과 화면을 surface로 그리기: `apps/web/src/features/advisor/request-view.tsx`

## Phase 4: US3 동작 (P2)

- [X] T017 [US3] 동작 연결(`open_adr_draft` → AdrDraftDialog 미리 선택, `add_ground`, `regenerate`, `feedback`): `apps/web/src/features/advisor/request-view.tsx`, `adr-draft-dialog.tsx`

## Phase 5: US4 지난 권고·보기 전환 (P2)

- [X] T018 [US4] AI 배치 ↔ 기본 보기 전환(SegmentedControl), legacy 표시: `apps/web/src/features/advisor/request-view.tsx`

## Phase 6: US5 운영 (P3)

- [X] T019 [US5] 설정 `layoutEnabled`(끄면 배치 호출 없음)·지표 `layout` 묶음(사용률·사유별): `apps/api/src/modules/advisor/application/settings.service.ts`, `metrics.ts`
- [X] T020 [P] [US5] 설정 화면 토글·현황 묶음: `apps/web/src/features/advisor/settings-form.tsx`, `metrics-view.tsx`

## Phase 7: Polish

- [X] T021 E2E: 기술 중심 권고 → 판정표가 첫 두 구획 안, 보기 전환, ADR 초안 버튼 → 미리보기, 새로 고침 같은 배치, axe: `apps/web/e2e/advice-surface.spec.ts`
- [X] T022 실제 Claude 스모크로 배치 품질·시간 기록(quickstart 성능 표): `apps/api/scripts/advisor-smoke.ts`, `specs/009-a2ui-advice-surface/quickstart.md`
- [ ] T023 전체 회귀(api 단위·통합, web 단위, E2E 전체, 타입·린트)
- [ ] T024 운영 반영(사용자 승인 뒤): 0028 적용, 007·008·009 순서로 main 반영
- [ ] T025 quickstart 수동 확인 1~9(사용자)

## Dependencies

- T003~T005(계약) → API(T006~T013, T019)와 웹(T014~T018, T020)은 병렬 → T021~T023
- 웹은 T005의 생성 타입만 기다린다. 배치 각본(T011)이 있어야 E2E(T021)가 결정적이다.
