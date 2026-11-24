# Implementation Plan: 아키텍처 리뷰 관리 (Architecture Reviews)

**Branch**: `005-architecture-reviews` | **Date**: 2026-11-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-architecture-reviews/spec.md`

## Summary

네 번째 업무 영역인 아키텍처 리뷰를 만든다.

- 시스템 아래 리뷰 회차를 열고, 회차마다 단계 게이트(착수 → 설계 → 오픈 전 등)별 리뷰(`REV-NNNN`)를 요청한다.
- 게이트별 체크리스트(기준선·원칙 근거, 템플릿 버전 고정)에 수행팀이 응답하고, 설계 요약·사용 기술·근거를 적는다.
- 결재선 틀의 단계 순서대로 아키텍트가 결재하고(앞 게이트 통과 후에만 요청), 마지막 단계가 통과·조건부 통과를 정한다.
- 지적사항(심각도·근거·담당자·기한)을 조치·종결까지 추적하고, 조건부 통과는 모두 닫히면 자동 통과된다.
- 목록·상세·회차별 게이트 현황·인용·⌘K·재검토 필요·할 일·알림을 제공하고, 영업에게는 진행 상태만 보인다.

기술적으로는 `gate-reviews` 모듈을 새로 두고, 검토 공통 모듈에 단계(순차) 결재 확장(ADR-0022)을, 정책에 영업의 REV 읽기 좁힘을,
Vercel Cron 하나(지적사항 기한)를 더한다([contracts/kernel-changes.md](contracts/kernel-changes.md)).

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS (001~004와 같음)

**Primary Dependencies**: 001~004와 같다. 새 의존성 없음(체크리스트 편집은 기존 `@dnd-kit`, 비교는 `diff`).

**Storage**: PostgreSQL(Supabase 도쿄). 마이그레이션 0021~:

1. `artifact_reviewer.stage`(검토 공통)
2. `review_gate`, `review_checklist_version`, `review_approval_line_version`, `review_cycle`
3. `review`, `review_ground_item`, `review_finding`, `review_finding_event`

**Testing**: Vitest 단위(단계 결재 도메인·결과 규칙·지적사항 전이·`rev@1`·템플릿 맞춤), Testcontainers 통합(인가 실패·영업 가림·
단계 순서·반려 후 재요청·자동 통과 원자성·재검토 전파·기한 cron 멱등·002~004 검토 회귀), Playwright + axe E2E(요청 → 체크리스트 →
2단계 결재 → 조건부 통과 → 지적사항 종결 → 자동 통과). 헌장 IV "리뷰 승인 E2E"를 포함한다.

**Target Platform**: Vercel Pro(`hnd1`), Supabase 도쿄. Cron 1개 추가(`0 23 * * *`).

**Project Type**: 웹 애플리케이션(001 모노레포에 모듈·화면 추가)

**Performance Goals**:

- 리뷰 1,000·시스템 200·지적사항 5,000에서 목록 필터·검색, 게이트 현황 2초 이내(SC-003)
- 단계 승인 후 다음 결재자 할 일은 같은 트랜잭션(SC-004)
- 자동 통과 전환은 지적사항 전이와 같은 트랜잭션(SC-006)
- 자동 저장 p95 500ms 이하(체크리스트 50항목 본문 약 80KB)

**Constraints**:

- 커널 공개 API만 쓴다(ADR-0004). 기준선 대비는 `BaselineConformance`만 쓴다.
- 원칙·기준선·ADR의 검토 API·응답·할 일 종류는 바꾸지 않는다(단계 확장은 선택).
- 001 FR-014 역할표는 넓히지 않는다(결재자는 아키텍트, 영업은 좁힘).

**Scale/Scope**:

- 리뷰 수천 건, 체크리스트 항목 최대 50, 결재 단계 최대 5, 지적사항 리뷰당 수십
- 화면: 리뷰 목록, 새 리뷰(시스템·회차·게이트), 편집(설계 요약·기술·근거·첨부·체크리스트 응답·사전 검사), 상세(결재 진행·체크리스트·
  지적사항), 지적사항 패널, 버전 비교, 인쇄, 시스템 게이트 현황, 관리(게이트·체크리스트·결재선 틀)

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 체크리스트 응답은 버전 본문(승인본 불변), 템플릿 버전 고정(R2·R4), 근거는 커널 참조 버전 고정, 지적사항 이력 테이블, 단계별 결재 기록·결과 전환 감사 |
| II 보안·접근 통제 | 통과 | 서버 판정(단계 요건·시스템 부문·현재 단계), 자기 승인 금지, 영업은 정책에서 REV 거부 + 진행 전용 응답(R8), 반출 권한·워터마크 |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml), RFC 9457 문제 유형(`not-your-turn`, `stage-unfilled`, `result-invalid`, `review-exists`), 생성 클라이언트 |
| IV 테스트 규율 | 통과 | 도메인 단위, 실제 PostgreSQL 통합(인가 실패·영업 가림), 리뷰 승인 E2E(헌장 명시) + axe, 002~004 회귀 |
| V 단순성 | 통과 | 새 의존성 없음. 결재는 공통 모듈 확장(R5), 템플릿은 산출물이 아닌 버전 행(R4), 집계 테이블 없음(R13) |
| VI 한국어·접근성 | 통과 | `ko.json`, 결재 진행·게이트 현황은 글로도 읽힘, 체크리스트 키보드 응답, axe 라이트·다크 |
| VII AI 준비성 | 통과 | `REV-…@vN`, 체크리스트 항목 번호, `F-n` 인용, 응답·지적사항 구조화(FR-039) |
| 서버리스 제약 | 통과 | 상태 없는 요청, Cron은 멱등(`reminded_at`), 브라우저 인쇄 |
| 낙관적 락 | 통과 | 초안 `If-Match`, 409 충돌 대화상자(공용) |
| 설계 방법론 | 통과 | `gate-reviews` = BC, 4계층, 모듈 간은 공개 서비스·커널 이벤트 |
| 기술 결정 기록 | 통과 | ADR-0022(검토 공통 모듈의 단계 결재 확장) 추가, 승인 후 Accepted |

## Project Structure

### Documentation (this feature)

```text
specs/005-architecture-reviews/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── openapi.yaml
│   └── kernel-changes.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/api/
├── prisma/schema/
│   ├── reviews.prisma              # ArtifactReviewer.stage
│   └── gate-reviews.prisma         # ReviewGate, ReviewChecklistVersion, ReviewApprovalLineVersion, ReviewCycle,
│                                   # Review, ReviewGroundItem, ReviewFinding, ReviewFindingEvent
├── prisma/migrations/0021_… ~
├── src/shared/authz/policy.ts      # REV 영업 읽기 좁힘
├── src/modules/artifacts/          # REV 일반 생성 차단
├── src/modules/reviews/            # approvalStages, currentStage, checkFinal, extra, replaceStageReviewer
├── src/modules/search/             # REV 검색(영업은 ID·제목)
└── src/modules/gate-reviews/
    ├── domain/                     # rev-body(zod), checklist(응답 규칙·템플릿 맞춤), gate-order, result, finding(전이)
    ├── application/                # gates·templates(관리), cycles, writer(작성·저장·근거·재리뷰·폐기), review 프로필
    │                               # (단계·결과·후처리), findings, views(상세·진행·현황), queries(목록), exports, deadlines(cron)
    ├── infrastructure/             # Prisma 저장소
    └── presentation/               # reviews·findings·gates·cycles 컨트롤러, cron, DTO
apps/api/test/integration/gate-reviews.int.spec.ts
apps/api/scripts/seed-reviews.ts    # 기본 게이트·템플릿, demo, perf
apps/api/vercel.json                # cron 추가

apps/web/src/
├── app/(shell)/reviews/
│   ├── page.tsx                    # 목록
│   ├── new/page.tsx                # 시스템·회차·게이트 고르기
│   └── [code]/
│       ├── page.tsx                # 상세(결재 진행·체크리스트·지적사항)
│       ├── v/[versionNo]/page.tsx
│       ├── edit/page.tsx
│       └── compare/page.tsx
├── app/(shell)/systems/[id]/reviews/page.tsx  # 시스템 게이트 현황(회차 선택)
├── app/(print)/reviews/[code]/print/page.tsx
├── app/(shell)/admin/review-gates/ # 게이트·체크리스트·결재선 틀 관리
├── features/reviews/               # 체크리스트 응답 표, 결재 단계 진행 바, 단계별 결재자 지정 대화상자, 지적사항 패널·폼,
│                                   # 게이트 현황 레일, 결과 선택, 사전 검사 패널(기준선 어긋남)
└── messages/ko.json                # reviews 네임스페이스
apps/web/e2e/reviews.spec.ts
docs/adr/0022-sequential-approval-stages.md
```

**Structure Decision**: 001~004 구조에 `gate-reviews` 모듈과 화면을 더한다. 공통 편집·검토 UI(`shared/review`)는 단계 방식
결재자 지정·진행 표시만 더해 쓴다. 사이드바에 "리뷰" 그룹(목록·시스템 현황)을 더하고, 리뷰 화면의 주 버튼은 "새 리뷰"다.
화면은 기존 디자인 표준(이미지 헤더, 한 줄 툴바, 번호 페이지네이션, 투명 표, 로딩 가이드 `docs/guides/loading-states.md`)과
사용자 취향(편집형 타이포그래피 + 움직임 있는 그래픽 요소, 카드 격자 지양)을 따른다. 게이트 현황은 진행 레일 그래픽으로 그린다.

## 구현 순서

스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다. 운영 마이그레이션이 필요한 단계는 사용자가 적용한
뒤에만 `main`에 push한다.

1. Foundational: 검토 공통 단계 확장(+ 002~004 회귀), 정책 영업 좁힘·REV 일반 생성 차단, 게이트·템플릿·회차 테이블과 시드, ADR-0022
2. US1 요청: `rev@1`, 회차·리뷰 생성(고유·앞 게이트), 근거(시스템 ADR 우선)·기술·첨부, 편집기
3. US2 체크리스트: 응답 규칙, 사전 검사, 응답 요약
4. US3 순차 결재: 리뷰 프로필(단계·결과), 단계별 결재자 지정·재지정, 결재 진행 UI
5. US4 지적사항: 생성·전이·자동 통과, 기준선 어긋남 후보
6. US5 조회: 목록·상세·영업 진행 응답·게이트 현황·인용·⌘K·버전 비교·인쇄
7. US7 관리: 게이트·체크리스트·결재선 틀 관리 화면
8. US6 재검토: 근거 변경 전파 확인·재검토 완료·재리뷰·템플릿 근거 변경 할 일
9. US8 할 일·알림: 종류 정리, 기한 cron
10. Polish: 시연·성능 seed, 접근성, 문구, quickstart, 성능 기록

## Complexity Tracking

| 추가 복잡도 | 필요한 이유 | 더 단순한 대안을 버린 이유 |
| --- | --- | --- |
| 검토 공통 모듈의 단계(순차) 결재 확장 | spec 결재선 = 단계별 순차 결재(사용자 확정) | 리뷰 모듈이 결재를 따로 구현하면 자기 승인 금지·댓글 확인·자격 상실·철회 규칙이 두 벌이 됨 |
| 영업 전용 진행 응답 + 정책 좁힘 | FR-031·SC-007: 본문 0건 노출 | 같은 DTO 필드 가림은 새 필드 추가 시 샐 위험 |
| Vercel Cron 추가 | 기한 임박 알림 1회(FR-036) | 화면 계산만으로는 알림을 보낼 수 없음 |
