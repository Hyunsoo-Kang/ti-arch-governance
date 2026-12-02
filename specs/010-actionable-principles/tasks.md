---
description: "실행형 원칙 구현 작업 목록"
---

# Tasks: 실행형 원칙 (Actionable Principles)

**Tests**: 헌장 IV — 판별·검증·변환 단위, 원칙 통합, E2E. 002·007~009 회귀 유지. 필드 규칙은 `data-model.md` `PrincipleBodyV2.*`.

## Phase 1: Foundational (계약 먼저)

- [ ] T001 `principle@2` 도메인 스키마(data-model `PrincipleBodyV2.statement`·`.problem`·`.benefits`·`.dos`·`.donts`·`.checks`·`.exceptions`·`.impacts`)와 판 판별 `parseBody(schema, raw)`, 버전 본문 DTO @2 → openapi·api-client 재생성: `apps/api/src/modules/principles/domain/principle-body.ts`, `apps/api/src/modules/principles/presentation/dto/`

## Phase 2: US1+US2 (P1)

- [ ] T002 [P] [US2] 단위 테스트: @2 검증·requireComplete(필수 구역별 오류)·@1→@2 변환·plainTextOf/summaryOf: `apps/api/src/modules/principles/domain/principle-body.spec.ts`
- [ ] T003 [US2] 작성·저장·검토 요청이 @2를 쓰고, @1 원칙의 새 버전은 변환된 @2 초안: `apps/api/src/modules/principles/application/principle-writer.ts` 외
- [ ] T004 [US1] 뷰·카탈로그·검색 텍스트·요약이 두 판을 다룸, 상세에 "이 원칙을 근거로 쓰는 체크리스트 항목·ADR"(기존 참조 데이터): `apps/api/src/modules/principles/application/*`
- [ ] T005 [US1] 시연 원칙 12개를 @2 실제 내용으로: `apps/api/scripts/seed-principles.ts`
- [ ] T006 [US2] 통합 테스트(@2 작성·필수 검증·@1 새 버전 변환·검색·카탈로그): `apps/api/test/integration/`
- [ ] T007 [P] [US1] 상세 본문 실행형 디자인(원칙·왜·한다✓/하지 않는다✗·확인 질문·예외·영향, 이전 형식 표시): `apps/web/src/app/(shell)/principles/[code]/page.tsx`, `apps/web/src/features/principles/`
- [ ] T008 [P] [US2] 편집기(목록 입력·순서·안내·필수 표시): `apps/web/src/features/principles/principle-editor.tsx`

## Phase 3: US3 (P2)

- [ ] T009 [US3] 카탈로그 읽기·인쇄·버전 비교(판이 달라도 대응 구역): `apps/web/src/features/principles/catalog-reader.tsx`, `print-layout.tsx`, `apps/web/src/app/(shell)/principles/[code]/compare/page.tsx`
- [ ] T010 [US3] E2E: 새 형식 작성 → 필수 누락 막힘 → 검토·승인 → 상세 구역 확인; 기존 E2E 회귀: `apps/web/e2e/principles.spec.ts`
- [ ] T011 전체 회귀(api 단위·통합, web 단위, E2E, 타입·린트)
- [ ] T012 quickstart 수동 확인(사용자): 시연 원칙 3개로 SC-001
