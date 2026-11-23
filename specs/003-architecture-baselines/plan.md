# Implementation Plan: 아키텍처 기준선 관리 (Architecture Baselines)

**Branch**: `003-architecture-baselines` | **Date**: 2026-11-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-architecture-baselines/spec.md`

## Summary

두 번째 업무 영역인 기준선을 만든다.

- 아키텍트가 근거 원칙과 기준 항목(기술·카테고리·버전 범위·채택 수준·퇴출 기한·설명·대체)으로 기준선을 쓰고, 부문 기준선은
  전사 공통 기준선을 기반으로 재정의·추가만 적는다.
- 원칙과 같은 검토(지정 검토자 전원 승인)로 확정하고, 개정·폐기·대체하며, 근거 원칙·기반 기준선 변경과 퇴출 기한 경과를
  재검토 필요로 알린다.
- 목록·상세·항목 단위 비교·항목 인용, 카테고리 × 채택 수준 기술 기준표(재정의·충돌 표시)와 워터마크 반출을 제공한다.

기술적으로는 002의 다중 검토를 공통 모듈 `reviews`로 옮겨(ADR-0020) 원칙과 기준선이 함께 쓰게 하고, 그 위에 `baselines`
모듈을 더한다. 분류 모듈에는 공유 기술 목록을, 커널에는 참조 관계 `extends`·댓글 `anchor`·`flagNeedsReview`를 더한다.

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS (001·002와 같음)

**Primary Dependencies**: 001·002와 같다. 새 의존성은 없다(버전 비교는 자체 함수, 끌기는 002의 `@dnd-kit`, 비교는 `diff`).

**Storage**: PostgreSQL(Supabase 도쿄). 마이그레이션 0014~ 순서는 다음과 같다.

1. 검토 테이블·enum 이름 변경(002 → `artifact_*`)
2. `ReferenceRelation.extends`, `artifact_comment.anchor`
3. `technology`
4. `baseline`, `baseline_item`, `baseline_sunset_notice`, `BaselineLevel`, 기존 BSL 본문 변환(B14)

**Testing**: 001·002와 같다(Vitest 단위·Testcontainers 통합·Playwright + axe E2E). 헌장 IV에 따라 기준선 검토 워크플로를
E2E로 검증하고, 002 원칙 테스트 전체를 회귀로 돌린다.

**Target Platform**: Vercel Pro(함수 리전 `hnd1`), Supabase 도쿄. Vercel Cron 1개(매일 00:10 KST, B10)를 API 프로젝트에 더한다.

**Project Type**: 웹 애플리케이션(001 모노레포에 모듈·화면 추가)

**Performance Goals**:

- 항목 5,000개(기준선 100개)에서 목록 필터·검색과 기준표 1초 이내(SC-005)
- 자동 저장 응답 p95 500ms 이하(항목 200개 본문 약 100KB)
- 근거·기반 변경 재검토 전파는 같은 트랜잭션(SC-003)

**Constraints**:

- 서버리스: 상주 워커 없음, 기한 검사는 Cron 엔드포인트(B10). PDF는 브라우저 인쇄(002 P9).
- 커널 공개 API만 쓴다(ADR-0004). 기준선·검토 모듈은 커널 테이블에 직접 접근하지 않는다.
- 002 원칙 API·응답·할 일 종류는 바꾸지 않는다(ADR-0020).

**Scale/Scope**:

- 기준선 영역당 최대 100개, 기준선당 항목 최대 200개, 기술 목록 수백 건
- 화면: 목록, 새로 만들기·편집(항목 표), 상세(유효 항목·버전·비교·댓글·검토), 기술 기준표, 인쇄 2종, 분류 관리의 기술 탭

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 근거·기반은 버전 고정 커널 참조(B6), 항목 번호 불변·재사용 금지(FR-005), 승인본 불변(기술 병합은 조회 해석으로, 본문 수정 없음 B4), 전파·기한 경과·재검토 완료·기술 병합 감사 |
| II 보안·접근 통제 | 통과 | 원칙과 같은 영역·부문 판정, 자기 승인 금지(편집자 포함), 기준표·목록은 서버에서 노출 계산(B8), 반출 권한·워터마크·감사, Cron 비밀값 인증, 기술 관리 관리자 전용 |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml), [contracts/kernel-changes.md](contracts/kernel-changes.md), 사전 검사 문제 유형(RFC 9457 type), 생성 클라이언트 |
| IV 테스트 규율 | 통과 | 버전 범위·유효 항목·충돌·사전 검사 단위 테스트, 실제 PostgreSQL 통합(인가 실패·전파·cron), 기준선 워크플로 E2E + axe, 002 회귀 |
| V 단순성 | 통과 | 새 의존성 없음, 검색 엔진·미리 계산 테이블 없음(B8). 검토 공통화는 두 영역이 실제로 같은 규칙을 써서 정당화됨(ADR-0020) |
| VI 한국어·접근성 | 통과 | `ko.json`, 채택 수준은 색 + 아이콘 + 글자(FR-004), 항목 표 키보드 편집·이동, axe 라이트·다크 |
| VII AI 준비성 | 통과 | 항목 단위 구조·`BSL-…@vN #no` 인용(FR-030), 버전 범위 구조화(B5), 공유 기술 목록으로 같은 기술 식별(B4) |
| 서버리스 제약 | 통과 | 상태 없는 요청, Cron 엔드포인트, 브라우저 인쇄 |
| 낙관적 락 | 통과 | 초안 `If-Match`, 409 충돌 대화상자(002 공용 컴포넌트) |
| 설계 방법론 | 통과 | `baselines` = BC, `reviews`는 영역 공통 BC(프로필 등록), 4계층, 이벤트 프로세스 내, 기한은 Cron(EDA 경량) |
| 기술 결정 기록 | 통과 | ADR-0020(검토 공통 모듈) 추가. 승인 후 Accepted로 바꾼다 |

미결 사항(게이트 아님)

- 운영 DB에 기존 BSL 산출물이 있는지 배포 전 읽기 전용 쿼리로 확인한다(B14).
- `CRON_SECRET`을 Vercel API 프로젝트 환경 변수에 사용자가 추가해야 한다(값은 저장소에 두지 않는다).

## Project Structure

### Documentation (this feature)

```text
specs/003-architecture-baselines/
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
├── vercel.json                     # crons: /api/v1/internal/cron/baseline-sunsets
├── prisma/schema/
│   ├── reviews.prisma              # principles.prisma에서 옮긴 ArtifactReviewRequest·ArtifactReviewer·ArtifactVersionEditor
│   ├── principles.prisma           # Principle만 남음
│   ├── taxonomy.prisma             # Technology
│   ├── artifacts.prisma            # ReferenceRelation.extends, ArtifactComment.anchor
│   └── baselines.prisma            # Baseline, BaselineItem, BaselineSunsetNotice, BaselineLevel
├── prisma/migrations/0014_… ~ 0017_…
├── src/modules/reviews/            # 신규: domain(review 규칙), application(ReviewWorkflow, 자격 상실 구독), infrastructure, index(ReviewProfile)
├── src/modules/principles/         # 검토 코드를 reviews 호출로 교체, PrincipleReviewProfile 등록
├── src/modules/taxonomy/           # technology 도메인·서비스·컨트롤러
├── src/modules/artifacts/          # extends, comment anchor, flagNeedsReview, BSL 일반 생성 차단
└── src/modules/baselines/
    ├── domain/                     # baseline-body(zod), version-range, effective-items, readiness(사전 검사), radar(충돌), baseline-rules(TransitionRule)
    ├── application/                # writer(작성·저장·번호·근거·기반), review 프로필, queries(목록·상세·기준표), sunset-cron, exports
    ├── infrastructure/             # Prisma 저장소(항목 행 포함)
    └── presentation/               # baselines.controller, radar, cron.controller, DTO
apps/api/test/integration/{baselines,technologies}.int.spec.ts
apps/api/scripts/seed-baselines.ts

apps/web/src/
├── app/(shell)/baselines/
│   ├── page.tsx                    # 목록
│   ├── new/page.tsx
│   ├── radar/page.tsx              # 기술 기준표
│   └── [code]/
│       ├── page.tsx                # 상세
│       ├── v/[versionNo]/page.tsx
│       ├── edit/page.tsx
│       └── compare/page.tsx
├── app/(print)/baselines/radar/print/page.tsx, [code]/print/page.tsx
├── app/(shell)/admin/taxonomy/     # 기술 탭 추가
├── features/review-editor/         # 002에서 옮김: use-autosave, conflict-dialog, markdown-field, request-review-dialog, review-panel, lifecycle-actions
├── features/baselines/             # 항목 표 편집기, 기술 콤보박스, 근거·기반 선택, 유효 항목 표, 비교, 기준표, 인쇄
├── features/principles/            # review-editor 사용으로 정리
└── messages/ko.json                # baselines·technologies 네임스페이스
apps/web/e2e/baselines.spec.ts
```

**Structure Decision**: 001·002 구조에 `reviews`·`baselines` 모듈과 화면을 더한다. 원칙과 기준선이 함께 쓰는 편집·검토 UI는
`features/review-editor`로 옮긴다. 사이드바에 "기준선" 그룹(목록·기술 기준표)을 더하고, "새로 만들기"와 사이드바 동작
버튼에 기준선을 연다. 화면은 001/002 디자인 표준(이미지 헤더, 한 줄 툴바, 표준 `SpringDropdown`, 번호 페이지네이션, 투명 표)을
따른다.

## 구현 순서

스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다.

1. Foundational
   - 검토 공통화(ADR-0020): 테이블 이름 변경 마이그레이션, `reviews` 모듈, 원칙 모듈 교체, 웹 `review-editor` 이동.
     002 단위·통합·E2E 전부 통과 확인
   - 커널: `extends`, 댓글 `anchor`, `flagNeedsReview`, BSL 일반 생성 차단
   - 기술 목록(테이블·검색·등록·seed), 기존 BSL 변환
2. US1 작성: `baseline@1`, 항목 번호, 버전 범위, 근거·기반 선택, 항목 행 저장, 사전 검사, 편집기 화면
3. US2 검토·승인: 기준선 `ReviewProfile`, 항목 댓글, 승인 시 근거·기반 검사
4. US3 조회·인용: 목록(항목 카테고리·기술 검색), 상세(유효 항목·참조 양방향), 버전 주소, 항목 비교, 항목 인용, ⌘K
5. US4 기술 기준표·반출
6. US5 개정·폐기·대체, 근거·기반 전파 확인, 기한 경과 Cron, 재검토 완료
7. US6 할 일·알림 종류 정리
8. Polish: 기술 관리 탭(수정·병합), seed(시험 기준선·성능용), 접근성, 문구, quickstart 시나리오
9. US7 세부 분류·스펙·관계(2026-11-23 추가, `taxonomy-draft.md`)
   - 분류: `taxonomy_term.parent_id`로 2단계. 예전 한 단계 카테고리 중 새 대분류와 코드가 같은 것은 대분류로 재사용하고,
     나머지는 사용 중지. 기준 항목은 소분류만 가리키며, 예전 카테고리를 가리키는 승인본 항목은 읽을 때 기술 기본 소분류로 해석
   - 스펙: 소분류 `spec_template`(jsonb) + 항목 `specs[]`(본문 `baseline@1`에 선택 필드로 추가, 형식 이름 유지). 저장 시 틀의
     이름·단위를 복사해 승인본의 뜻을 고정
   - 관계: `technology_relation`(runs_on·provided_by·implements·succeeds, 버전 조건). 사전 검사 경고 `relation-conflict`,
     편집기 제안, 기준표 관련 카드 강조

## Complexity Tracking

헌장 위반 없음. 검토 공통 모듈은 두 영역이 같은 규칙을 실제로 쓰므로 추가하며 ADR-0020에 기록한다. 커널 변경(`extends`,
`anchor`, `flagNeedsReview`)은 권한을 넓히지 않는 일반 기능이다.
