# 026 api-module-boundaries

API 모듈 경계 정리(구조 리팩터링). 헌장 설계 원칙 1·3·4·6 점검에서 나온 항목 중 **HTTP 계약(openapi.json)과
DB 스키마(마이그레이션)를 바꾸지 않고** 고칠 수 있는 것만 고쳤다. 동작·응답은 그대로다.

## 바꾼 것

| # | 문제 | 바꾼 것 |
|---|---|---|
| 1 | Prisma include 모양이 모듈 밖으로 나감: `summaryInclude`·`SummaryRow`(검색·프로젝트 허브가 사용), `projectSelect` | `ArtifactSummaries`가 평범한 `ArtifactSummarySource`를 넘기고 `summarizeArtifact`는 그것만 받는다. include·변환은 artifacts 안에만. `projectSelect` 공개 중단 |
| 1 | 커널 표 `artifact_reference`를 baselines·compliance·gate-reviews·decisions가 각자 Prisma로 읽음(19곳) | `ArtifactReader.outgoing`·`referencesByIds`·`edges`가 `ReferenceRecord`로 돌려준다 |
| 1 | users 응용 계층의 `UserWithView`(Prisma payload)가 저장소 포트 타입 | 평범한 `UserRecord`. include·변환은 `infrastructure/user-record.ts`, 내 정보 조회도 저장소를 거친다 |
| 1 | advisor 저장소가 도구 호출·초안 지적·마지막 점검을 Prisma 행으로 반환 | `ToolCallEntry`·`DraftFindingRecord`·`LastCheckRecord`(JSON 열 `citations`는 읽을 때 확인) |
| 2 | 프로젝트 허브가 `adr`·`adr_technology` 표를 직접 읽음 | decisions `AdrFacts.supersededIds`·`technologyIds` |
| 2 | advisor가 `division`·`project_system`·`artifact_version` 표를 직접 읽음(초안 점수, 부문 조회, 부문 정책, 범위 판정) | users `DivisionDirectory`, taxonomy `ProjectService.systemIdsOf`, `ArtifactReader.versionContent`. advisor의 `DivisionDirectory`는 이들에 위임하는 얇은 어댑터 |
| 2 | taxonomy가 `division`·`app_user` 표를 직접 읽음(프로젝트·시스템 등록) | users `DivisionDirectory.idOf`, `SUBJECT_READER` |
| 3 | 알림 읽음 처리(쓰기)가 조회 클래스 `ListInboxQuery.markRead`에 있음 | `InboxService.markRead` + 저장소 `markNotificationsRead` |
| 5 | ADR '대체되었는가'를 곳곳에서 `Boolean(supersededByArtifactId)`로 따로 판단 | `isSuperseded`(decisions/domain/supersede.ts) 한 규칙. 허브도 `AdrFacts`로 같은 규칙을 쓴다 |
| 6 | `proposedScope`가 형식 없는 객체(`object`/`Record<string, unknown>`)로 저장·전달되고 컨트롤러가 `as AiRequestDto`로 덮음 | 도메인 스키마 `ProposedScope`(zod, 읽을 때 확인, 모양이 다르면 `StoredShapeError`). 쓰는 쪽(범위 확인 단계)과 읽는 쪽이 같은 타입을 쓰고 캐스트를 없앴다(`SurfaceClaim`의 TS 전용 인덱스 시그니처 제거 — 스키마는 그대로) |

## 문서로만 남긴 것(마이그레이션이나 계약 변경이 필요)

### 4. '폐기(discarded)' 표현 세 가지 — 하나로 합치지 않음

1. **커널**: 폐기는 `kernel.deprecate` → `artifact.lifecycle='deprecated'`, 승인본 `status='deprecated'`(모든 종류 공통)
2. **영역 행**: `review.discarded_at`(gate-reviews), `compliance_assessment.discarded_at`(compliance). 같은
   트랜잭션에서 쓴다(REV는 `afterDeprecated` 훅, CMP는 `AssessmentWriter.discard`). 부분 유일 인덱스
   (`review_cycle_gate_key`, `compliance_assessment_campaign_system_key`)가 이 열에 걸려 있어 리뷰·평가의
   '폐기됨'의 원천은 이 열이다.
3. **파생 값**: compliance `stageOf`의 `'discarded'`, gate-reviews 목록 상태 `'discarded'`, authz
   `progressVersionOf`의 `discarded: boolean`, 검색의 `DISCARDED` SQL(`EXISTS … discarded_at IS NOT NULL`),
   프로젝트 허브의 `discardedAt !== null`.

한 소유자·한 술어로 모으려면 검색 SQL(LIMIT 전에 걸러야 함)과 허브가 두 영역 표를 직접 읽지 않게 해야 하는데,
그러려면 커널에 '폐기됨'을 비정규화한 열이나 공용 뷰가 필요하다(마이그레이션). 이번엔 하지 않았다.

### 5. ADR 대체 저장 세 곳 — 읽기만 `isSuperseded`로 모음

1. 대체하는 ADR 버전의 `artifact_reference(relation='supersedes')` — 작성 중 선언, 순환 검사용 사슬(`ArtifactReader.edges`)
2. 대체된 ADR의 `adr.superseded_by_artifact_id` — 대체하는 ADR 승인 시 써짐. '지금 대체되었는가'의 원천
3. `artifact_version.status='superseded'`(+`supersedes_version_id`) — 한 산출물 안에서 옛 승인본이 새 승인본으로
   바뀐 것(개정). ADR 사이 대체와 다른 개념

저장을 하나로 합치려면 마이그레이션이 필요하다. 판단은 모두 2를 `isSuperseded`로 읽는다.

### 남은 모듈 간 표 직접 읽기(이번 범위 밖)

- 영역 모듈(baselines·compliance·decisions·gate-reviews)이 커널 `artifact`·`artifact_version`·`artifact_comment`를
  include·원시 SQL로 읽음(목록·진행 표시·기준선 대조). 커널 읽기 모델을 따로 설계해야 함
- 검색(`search.query.ts`)의 원시 SQL이 리뷰·평가·시스템·부문 표를 직접 조인 — 4번과 같은 이유
- 프로젝트 허브가 `review`·`compliance_assessment`·`review_gate`·`ai_request`·`technology`·`app_user`를 읽음
- inbox가 `artifact` 표를 읽음(부문 필터·인용) — artifacts→inbox 의존이 있어 inbox→artifacts는 순환. 포트 역전이 필요
- taxonomy가 `review_gate`(프로젝트 게이트 계획)·`baseline_item`(기술 사용처)을 읽음 — gate-reviews·baselines가
  taxonomy에 의존해 역방향 import는 순환
- artifacts가 `division`·`app_user`·`artifact_term`·`artifact_tag`, audit·compliance·gate-reviews가 `app_user`·
  `role_assignment`, auth가 `session`을 읽음

### 손대지 않은 것(사용자 결정 대기 또는 계약·DB 변경 필요)

- 내보내기(export) 권한 규칙, 검토자 이탈·사용자 비활성화 동작 — 사용자 결정 대기
- `ToolCallDto.args`(형식 없는 값) — 응답 계약 변경 필요
- `ai_advice_surface.fallback` — DB·계약 변경 필요

## 검증

- `pnpm --filter api openapi:check` 통과, `apps/api/src/openapi.json` 변경 없음
- 새 마이그레이션 없음, `node scripts/check-migrations.mjs` 통과
- typecheck·lint·단위·통합 시험 통과. 옮긴 로직에 단위 시험 추가: `InboxService.markRead`, `readProposedScope`,
  `summarizeArtifact`, `isSuperseded`(그리고 `DraftScoring`·`CompliancePrejudgment` 시험을 새 의존에 맞춤)
