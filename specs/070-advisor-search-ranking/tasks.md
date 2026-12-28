# 070 작업 목록

입력: [spec.md](spec.md), [plan.md](plan.md). 경로는 `apps/api` 기준. `[P]`는 다른 작업과 파일이 겹치지 않는다.

## 1. 측정 준비

- [x] T001 질문·정답 묶음(20개 이상)과 지어낸 문서: `test/fixtures/advisor/search-corpus.ts`
- [x] T002 묶음을 재는 통합 시험과 바꾸기 전 값 기록: `test/integration/advisor-search.int.spec.ts`, `plan.md`

## 2. 관련도 순위 (US1)

- [x] T003 낱말 나누기·점수 단위 시험을 먼저 쓰고 구현: `src/modules/advisor/domain/search-terms.ts`
- [x] T004 [P] 공용 글 대조: `src/shared/text/term-match.ts`, `src/modules/search/application/search.query.ts`
- [x] T005 승인본 찾기: `src/modules/artifacts/application/search-approved.query.ts`
- [x] T006 도구가 점수로 정렬: `src/modules/advisor/application/tools/search-artifacts.ts`
- [x] T007 순서·초안 제외·`%` 통합 시험

## 3. 리뷰·평가 내용 (US2)

- [x] T008 권한이 다른 사용자별 통합 시험을 먼저 쓴다
- [x] T009 리뷰 내용 찾기: `src/modules/gate-reviews/application/review-digests.ts`
- [x] T010 평가 의견 찾기: `src/modules/compliance/application/assessment-digests.ts`

## 4. 별칭 (US3)

- [x] T011 `namesOf`: `src/modules/taxonomy/application/technology.service.ts`, `system.service.ts`
- [x] T012 낱말 넓히기와 합치기, 단위·통합 시험

## 5. 마무리

- [x] T013 바꾼 뒤 값 기록(SC-001~SC-004)
- [x] T014 구조 문서 갱신: `docs/architecture/05-cross-cutting.md`
- [x] T015 저장소 전체 검사와 헌장 점검
