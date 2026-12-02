# Tasks: 프로젝트 허브 (Project Hub)

**Input**: `specs/012-project-hub/spec.md` · **Tests**: 헌장 IV — 건강·게이트 규칙 단위 테스트, API 통합 테스트(인가 실패·영업 가림 포함), E2E 회귀

## Phase 1 — 기반

- [x] T001 마이그레이션 `0032_project_hub`: `ProjectPhase` enum, `project.phase`·`lead_architect_id`·`pm_id`, `project_gate_plan(project_id, gate_id, due_on)`
- [x] T002 Prisma 스키마(taxonomy·gate-reviews·identity 관계) + `prisma generate`
- [x] T003 [P] 도메인 `projects/domain/health.ts`·`gate-progress.ts`·`period.ts` + 단위 테스트

## Phase 2 — US3 프로필 관리

- [x] T010 `ProjectService` 생성·수정에 단계·리드·PM·게이트 계획 기한(검증·감사)
- [x] T011 DTO 확장(ProjectDto: phase·leadArchitect·pm·gatePlan), `GET /projects/member-candidates`

## Phase 3 — US2 허브 상세

- [x] T020 `ProjectHubReader`: 열람 규칙을 적용해 ADR·리뷰·평가·시정 조치·예외·AI 요청·기술 수준을 모은다
- [x] T021 `GET /projects/{id}/overview` + DTO
- [x] T022 통합 테스트: 개요 절·건강 이유·다른 부문 404·영업 가림·AI 본인만

## Phase 4 — US1 포트폴리오 목록

- [x] T030 목록 보강(요약·건강·다음 게이트·수) + `phase`·`health`·`sort` 필터, 기본 정렬
- [x] T031 통합 테스트: 필터·정렬·기존 질의 유지

## Phase 5 — 웹

- [x] T040 OpenAPI·api-client 재생성
- [x] T041 목록: 포트폴리오 줄(건강 점·단계 칩·진척 막대·수)·필터·표 보기 전환
- [x] T042 상세: 머리(단계 진행·건강 이유), 절(게이트·결정·기술·컴플라이언스·AI·활동), 고정 옆 칸(개요·팀·시스템·빠른 동작)
- [x] T043 편집 대화상자: 단계·리드·PM·게이트 계획 기한
- [x] T044 새 ADR·새 리뷰 `?project=` 미리 고르기
- [x] T045 문구(ko.json `projects`)

## Phase 6 — 시연·검증

- [x] T050 `seed:projects demo` 확장: 부문별 6개 이상 프로젝트, 단계·리드·게이트 계획, 기존 ADR·리뷰 연결(멱등)
- [x] T051 tsc·lint·prettier·단위·통합·E2E(projects·a11y)·브라우저 확인
