# Tasks: 빈 상태 화면 (Empty States)

**Input**: `specs/019-empty-states/spec.md` · **Tests**: 헌장 IV — 단위(모션 수식·조건 판정), 기존 E2E 회귀

## Phase 1 — 공용

- [x] T001 `melt.ts`: smoothstep·진행도·프레임 스타일·`useMeltIn`(한 번 재생, 문턱 필터는 진행 중만, 동작 줄이기면 즉시) + 단위 테스트
- [x] T002 선 그림 4종(`filtered`·`empty`·`done`·`error`), 토큰 색
- [x] T003 `EmptyState`·`EmptyRow`·`ClearFiltersButton`, `compact`·`size="lg"`·`minHeight`
- [x] T004 `hasFilters` + 단위 테스트, 문구(`emptyState.*`)

## Phase 2 — 교체

- [x] T010 목록·표: 원칙·기준선·ADR·리뷰·평가·회차·회차 대상·AI 권고 이력·기술 카탈로그·감사 기록·사용자·프로젝트(조건 지우기 포함)
- [x] T011 기술 기준표(`/baselines/radar`): 큰 그림, 조건 지우기, 안내 문구
- [x] T012 결정 관계·결정 타임라인·원칙 카탈로그·카탈로그 순서·기준선 적용 항목·회차 진행·컴플라이언스 현황판
- [x] T013 compact: 프로젝트 허브 6구역, 홈 위젯(`EmptyNote`·할 일 묶음), 컴플라이언스 현황·시스템 패널, 지적사항·시정 조치·댓글·기술 관계·평가표 목록·AI 권고 구역, 알림
- [x] T014 `SpringyInput` 바깥 값 변경 동기화(조건 지우기 때 검색 칸 비움)

## Phase 3 — 검증

- [x] T020 라이트·다크 화면 확인(평가 필터 결과 없음, ADR, 기술 기준표, 프로젝트 허브)
- [x] T021 typecheck·lint·format·단위·E2E 전체
