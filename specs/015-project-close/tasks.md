# Tasks: 프로젝트 종료·다시 진행 (Project Close)

**Input**: `specs/015-project-close/spec.md` · **Tests**: 헌장 IV — API 통합(인가 실패·409 포함), E2E

## Phase 1 — 확인·API

- [x] T001 기존 동작 확인: `PATCH /projects/{id}`의 `status`·If-Match·감사, 종료 효과(`checkArtifactProject`·권고 요청 검사·`computeHealth`·고르기 `status=active`)
- [x] T002 통합 테스트: 종료·다시 진행, 감사 전후, 수행팀·영업 403, 다른 부문 404, 낡은 etag 409, 잘못된 상태 400, 진행·종료 필터

## Phase 2 — 웹

- [x] T010 `useSetProjectStatus` + 프로젝트 목록·고르기 캐시 무효화(`sharedKeys.activeProjects`·`allProjects`)
- [x] T011 상세 머리 **프로젝트 종료**/**다시 진행** 단추와 확인 대화상자(효과 안내·완료 표시·오류)
- [x] T012 문구(ko.json `projects.statusChange`)

## Phase 3 — 문서·검증

- [x] T020 사용자 가이드 3.6 종료·다시 진행, 상태 흐름, "확인 필요" 제거
- [x] T021 E2E: 종료 → 기본 목록에 없음 → 종료 필터 → 다시 진행 → 기본 목록(axe 포함)
- [x] T022 typecheck·lint·format·단위·openapi:check·통합·E2E(projects·adrs·a11y)
