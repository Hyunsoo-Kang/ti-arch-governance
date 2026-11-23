# Implementation Plan: 아키텍처 결정 기록 관리 (Architecture Decision Records)

**Branch**: `004-architecture-decisions` | **Date**: 2026-11-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-architecture-decisions/spec.md`

## Summary

세 번째 업무 영역인 ADR을 만든다.

- 아키텍트가 배경·결정 동인·검토한 대안(장단점)·결정·결과·관련 기술·대상 시스템·근거(원칙 버전, 기준선 항목)로 ADR을 쓴다.
  수행팀·공통개발은 제안을 쓰고 아키텍트가 넘겨받는다.
- 적용 범위에 걸리는 모든 승인 기준선과 자동 대조해, 금지·기한 지난 퇴출 예정 기술을 쓰면 예외 사유와 그 기준선 쪽 검토자
  승인을 요구한다.
- 원칙·기준선과 같은 검토(지정 검토자 전원 승인)로 확정하고, 개정(결정은 고정)·폐기·새 ADR로 대체하며, 근거 변경 시 재검토
  필요를 알린다.
- 목록·상세·버전 비교·인용·⌘K, "이 기술을 다룬 결정", 결정 관계 그래프·타임라인을 제공한다.

기술적으로는 `decisions` 모듈을 새로 두고, 커널에 담당자 변경 명령을, 검토 공통 모듈에 검토자 요건 확장 지점을, 분류에
시스템 목록을, 기준선 모듈에 기준선 대비 검사 공개 서비스를 더한다([contracts/kernel-changes.md](contracts/kernel-changes.md)).

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS (001~003과 같음)

**Primary Dependencies**: 001~003과 같다. 새 의존성은 없다(그래프는 SVG 직접 배치, 비교는 `diff`, 끌기는 `@dnd-kit`).

**Storage**: PostgreSQL(Supabase 도쿄). 마이그레이션 0019~:

1. `system` 테이블
2. `adr`, `adr_ground_item`, `adr_technology`, `adr_system`
3. (필요 시) 기존 ADR 본문 `adr@1` 변환 — 운영 DB 읽기 전용 확인 뒤 결정(D15)

**Testing**: Vitest 단위(본문 스키마·대안 번호·사전 검사·대체 순환·결정 고정·기준선 대비), Testcontainers 통합(인가 실패·제안
넘겨받기·기준선 검토자 요건·대체 적용·전파·시스템 병합), Playwright + axe E2E(ADR 작성→예외→검토→승인→대체). 헌장 IV가
명시한 "ADR 상태 전이 E2E"를 포함한다. 002·003 회귀 전체.

**Target Platform**: Vercel Pro(`hnd1`), Supabase 도쿄. 새 Cron 없음.

**Project Type**: 웹 애플리케이션(001 모노레포에 모듈·화면 추가)

**Performance Goals**:

- 승인 ADR 1,000건·시스템 200개에서 목록 필터·검색 2초 이내(SC-003)
- 관계 보기(사슬 10단계·근거 20개) 3초 이내(SC-006)
- 자동 저장 p95 500ms 이하(대안 10개 본문 약 60KB)
- 대체 적용·전파는 승인과 같은 트랜잭션(SC-005)

**Constraints**:

- 커널 공개 API만 쓴다(ADR-0004). ADR 모듈은 기준선 본문을 직접 해석하지 않고 `BaselineConformance`를 쓴다.
- 원칙·기준선 API·응답·할 일 종류는 바꾸지 않는다(검토자 요건은 선택 확장).
- 001 FR-014 확장(수행팀 ADR 제안)은 ADR-0021로 기록하고 001 spec 표를 함께 고친다.

**Scale/Scope**:

- ADR 수천 건, 대안 최대 10, 근거 최대 30, 대체 최대 5, 시스템 수백
- 화면: 목록, 새로 만들기, 편집(대안 표·근거·대체·기준선 대비 패널), 상세(결정 요약·대안 비교·관계), 버전 비교, 관계 보기,
  타임라인, 인쇄, 분류 관리의 시스템 탭, 기술 기준표·기준선 상세의 "이 기술을 다룬 결정"

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 근거·대체는 버전 고정 커널 참조(D6·D7), 대안 번호 불변·재사용 금지(D3), 승인본 불변, 개정에서 결정 고정(D13), 예외 사유·어긋남 스냅숏 보관, 대체·넘겨받기·재검토 완료 감사 |
| II 보안·접근 통제 | 통과 | 서버 판정(영역·부문·제안 담당자), 자기 승인 금지(편집자 포함), 기준선 예외는 그 기준선 쪽 아키텍트 승인 필수(D9), 그래프·후보에서 볼 수 없는 산출물 가림, 반출 권한·워터마크·감사 |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml), RFC 9457 문제 유형(`decision-locked`, `reviewer-requirement`, `baseline-exception-required` 등), 생성 클라이언트 |
| IV 테스트 규율 | 통과 | 도메인 단위, 실제 PostgreSQL 통합(인가 실패 포함), ADR 상태 전이 E2E(헌장 명시) + axe, 002·003 회귀 |
| V 단순성 | 통과 | 새 의존성 없음. 커널 생애 상태 추가 없이 `deprecated` + 대체 산출물(D7). 검토자 요건 확장 지점은 이번 spec이 실제로 필요로 함(Complexity Tracking) |
| VI 한국어·접근성 | 통과 | `ko.json`, 그래프·타임라인 표 보기(FR-028), 대안 표 키보드 편집, axe 라이트·다크 |
| VII AI 준비성 | 통과 | 결정·대안·근거·예외·관련 기술·시스템 구조화, `ADR-…@vN`·`대안 n` 인용(FR-032) |
| 서버리스 제약 | 통과 | 상태 없는 요청, 브라우저 인쇄, Cron 불필요 |
| 낙관적 락 | 통과 | 초안 `If-Match`, 409 충돌 대화상자(공용) |
| 설계 방법론 | 통과 | `decisions` = BC, 4계층, 모듈 간은 공개 서비스(`BaselineConformance`)와 커널 이벤트 |
| 기술 결정 기록 | 통과 | ADR-0021(수행팀 ADR 제안 + 검토자 요건 확장) 추가, 승인 후 Accepted |

미결 사항(게이트 아님)

- 운영 DB에 기존 ADR 산출물이 있는지 배포 전 읽기 전용으로 확인한다(D15).

## Project Structure

### Documentation (this feature)

```text
specs/004-architecture-decisions/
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
│   ├── taxonomy.prisma             # System
│   └── decisions.prisma            # Adr, AdrGroundItem, AdrTechnology, AdrSystem
├── prisma/migrations/0019_… ~
├── src/modules/artifacts/          # transferOwner, ADR 일반 생성 차단
├── src/shared/authz/policy.ts      # writable.delivery += ADR
├── src/modules/reviews/            # ReviewProfile.reviewerRequirements, 요건 확인
├── src/modules/taxonomy/           # system 도메인·서비스·컨트롤러
├── src/modules/baselines/          # BaselineConformance(check, resolveItem) 공개
└── src/modules/decisions/
    ├── domain/                     # adr-body(zod), option-numbering, readiness(사전 검사), supersede(순환), decision-lock
    ├── application/                # writer(작성·저장·근거·대체·넘겨받기), review 프로필(요건·후크), views, queries(목록·기술별·타임라인), graph, exports
    ├── infrastructure/             # Prisma 저장소(조회용 행 포함)
    └── presentation/               # adrs.controller, systems는 taxonomy, DTO
apps/api/test/integration/{decisions,systems}.int.spec.ts
apps/api/scripts/seed-decisions.ts  # 시연 데이터(대체 사슬·예외 포함)

apps/web/src/
├── app/(shell)/adrs/
│   ├── page.tsx                    # 목록
│   ├── new/page.tsx
│   ├── timeline/page.tsx
│   └── [code]/
│       ├── page.tsx                # 상세
│       ├── v/[versionNo]/page.tsx
│       ├── edit/page.tsx
│       ├── compare/page.tsx
│       └── graph/page.tsx          # 관계 보기
├── app/(print)/adrs/[code]/print/page.tsx
├── app/(shell)/admin/taxonomy/     # 시스템 탭
├── features/adrs/                  # 대안 표 편집기, 근거·대체 선택기, 기준선 대비 패널, 결정 요약, 대안 비교 표, 그래프(SVG)·표, 타임라인
├── features/baselines/             # 기준표 패널·기준선 상세에 "이 기술을 다룬 결정"
├── shared/ui/system-combobox.tsx   # 시스템 고르기·등록(기술 콤보박스와 같은 모양)
└── messages/ko.json                # adrs·systems 네임스페이스
apps/web/e2e/adrs.spec.ts
```

**Structure Decision**: 001~003 구조에 `decisions` 모듈과 화면을 더한다. 공통 편집·검토 UI는 `shared/review`를 쓴다. 사이드바에
"ADR" 그룹(목록·타임라인)을 더하고, ADR 화면에서는 사이드바 주 버튼이 "새 ADR"이 된다(003의 경로별 주 버튼). 화면은 001~003
디자인 표준(이미지 헤더, 한 줄 툴바, 표준 `SpringDropdown`, 번호 페이지네이션, 투명 표)을 따른다.

## 구현 순서

스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다. 운영 마이그레이션이 필요한 단계는 사용자가 적용한
뒤에만 `main`에 push한다.

1. Foundational: 커널 `transferOwner`·ADR 일반 생성 차단, 정책 표, 검토자 요건 확장 지점(원칙·기준선 회귀), 시스템 목록,
   `BaselineConformance`, ADR-0021
2. US1 작성: `adr@1`, 대안 번호, 근거(원칙·기준선 항목)·대체 선택, 조회용 행, 사전 검사, 제안·넘겨받기, 편집기 화면
3. US2 검토·승인: ADR 프로필(요건: 기준선 검토자), 예외 사유, 승인 재검사, 대안 댓글
4. US3 조회·인용: 목록·상세·버전 주소·비교·인용·⌘K, "이 기술을 다룬 결정"(기준표·기준선 상세 연결), 인쇄·반출
5. US4 개정·폐기·대체: 개정(결정 고정), 새 ADR로 대체 흐름, 대체 적용·전파
6. US5 재검토: 근거 변경 원인 표시·재검토 완료
7. US6 그래프·타임라인
8. US7 할 일·알림 종류 정리
9. Polish: 시스템 관리 탭, 시연 seed, 접근성, 문구, quickstart

## Complexity Tracking

| 추가 복잡도 | 필요한 이유 | 더 단순한 대안을 버린 이유 |
| --- | --- | --- |
| 검토 공통 모듈의 `reviewerRequirements` 확장 지점 | clarify Q2: 기준선 예외 ADR은 그 기준선 쪽 아키텍트 승인이 필수 | ADR 모듈이 검토 요청을 따로 구현하면 공통 규칙(전원 승인·자격 상실·철회)과 어긋남 |
| `BaselineConformance` 모듈 간 공개 서비스 | clarify Q4: 적용 범위의 모든 기준선 자동 대조 | ADR 모듈이 기준선 본문을 직접 해석하면 유효 항목 규칙이 두 곳에 생김 |
