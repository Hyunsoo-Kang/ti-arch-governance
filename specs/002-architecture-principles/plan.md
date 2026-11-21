# Implementation Plan: 아키텍처 원칙 관리 (Architecture Principles)

**Branch**: `002-architecture-principles` | **Date**: 2026-11-21 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-architecture-principles/spec.md`

## Summary

첫 업무 영역인 원칙을 만든다.

- 아키텍트가 TOGAF 형식(이름·서술·근거·시사점)으로 원칙을 쓰고, 같은 영역 아키텍트와 함께 고친다.
- 지정 검토자 전원 승인으로 확정하고, 개정·폐기·대체하며, 개정·폐기는 참조 산출물에 재검토를 전파한다.
- 목록·상세·버전 비교·인용 복사, 버전별 검토 댓글, 아키텍트가 순서를 정하는 카탈로그와 워터마크 인쇄 반출을 제공한다.

기술적으로는 001 산출물 커널 위에 `principles` 모듈을 더한다. 커널에는 다른 영역도 쓸 세 가지를 일반화해 넣는다.

- 사업부문 집합(ADR-0019)
- 본문 검색
- 버전 댓글

다중 검토는 원칙 모듈 안에 두고, 커널에는 등록 함수(`TransitionRule`)로만 끼운다.

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS (001과 같음)

**Primary Dependencies**: 001과 같다. 웹에 다음을 더한다.

- `react-markdown` 10, `remark-gfm` 4, `rehype-sanitize` 6: 안전한 마크다운 렌더링(P3)
- `diff` 9: 항목별 버전 비교(P6)
- `@dnd-kit/core` 6, `@dnd-kit/sortable` 10: 카탈로그 순서 끌기·키보드 이동(P8)

**Storage**: PostgreSQL(Supabase 도쿄). 마이그레이션 0010~ 순서는 다음과 같다.

1. `artifact_division`
2. 검색 평문
3. `artifact_comment`
4. 원칙 테이블 4개

**Testing**: 001과 같다(Vitest 단위·Testcontainers 통합·Playwright + axe E2E). 헌장 IV에 따라 원칙 상태 전이
워크플로를 E2E로 검증한다.

**Target Platform**: Vercel Pro(함수 리전 `hnd1`), Supabase 도쿄, 최신 Chrome·Edge·Safari. 인쇄는 Chrome·Edge 기준이다.

**Project Type**: 웹 애플리케이션(001 모노레포에 모듈·화면 추가)

**Performance Goals**:

- 원칙 300개 영역에서 목록 필터·검색·카탈로그 1초 이내(SC-005)
- 자동 저장 응답 p95 500ms 이하
- 개정 승인 시 재검토 전파는 같은 트랜잭션에서 처리(SC-003)

**Constraints**:

- 서버리스: 서버 PDF 생성 없이 브라우저 인쇄로 반출한다(P9).
- 원칙 하나의 본문은 최대 약 30KB로, 함수 본문 4.5MB 제한과 무관하다.
- 커널 공개 API만 쓴다(ADR-0004). 원칙 모듈은 커널 테이블에 직접 접근하지 않는다.

**Scale/Scope**:

- 원칙 영역당 수백 개, 버전당 댓글 수십 개
- 화면 7개: 목록, 새로 만들기·편집, 상세(버전·비교·댓글·검토), 카탈로그, 카탈로그 순서 편집, 인쇄(카탈로그·단건)

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 커널 불변 규칙 그대로. 버전 고정 참조, 개정·폐기 재검토 전파(폐기 전파 추가), 댓글 수정·삭제 불가, 상태 전이·검토 결정·순서 이동·반출 감사 |
| II 보안·접근 통제 | 통과 | 서버 RBAC + 부문 격리를 부문 집합에 그대로 적용(ADR-0019), 원칙 쓰기·검토는 영역으로 더 좁힘, 자기 승인 금지(편집자 포함), 반출 권한·워터마크·감사(P9), 마크다운 sanitize(P3) |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml)과 [contracts/kernel-changes.md](contracts/kernel-changes.md), `forbidNonWhitelisted`, RFC 9457, 생성 클라이언트 |
| IV 테스트 규율 | 통과 | 전이 규칙·순위 계산·정책 단위 테스트, 실제 PostgreSQL 통합(인가 실패 포함), 원칙 워크플로 E2E + axe |
| V 단순성 | 통과 | 검색 엔진·PDF 서버·실시간 공동 편집 없음. 다중 검토는 원칙 모듈에만(일반화는 리뷰 spec에서 필요 시) |
| VI 한국어·접근성 | 통과 | `ko.json` 문구, 린트로 하드코딩 차단, 키보드 순서 이동, axe 라이트·다크 |
| VII AI 준비성 | 통과 | 항목별 구조 본문(`principle@1`), `CODE@vN` 인용, 분류·태그, 관련 원칙 링크, 평문 검색 칸 |
| 서버리스 제약 | 통과 | 상태 없는 요청, 브라우저 인쇄, 자동 저장은 짧은 PATCH |
| 낙관적 락 | 통과 | 초안 `If-Match`, 메타데이터 `If-Match`, 409 충돌 대화상자 |
| 설계 방법론 | 통과 | `principles` 모듈 = BC, 4계층, 커널 공개 서비스만 사용, 이벤트는 프로세스 내 |
| 기술 결정 기록 | 통과 | ADR-0019(산출물 부문 집합) 추가. 승인 후 Accepted로 바꾼다 |

미결 사항(게이트 아님)

- 화면 캡처로 워터마크 없는 사본을 만드는 것은 막을 수 없다. 반출 시도 기록으로 추적한다(P9).

## Project Structure

### Documentation (this feature)

```text
specs/002-architecture-principles/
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
│   ├── artifacts.prisma          # ArtifactDivision, searchText, ArtifactComment
│   └── principles.prisma         # Principle, PrincipleVersionEditor, PrincipleReviewRequest, PrincipleReviewer
├── prisma/migrations/0010_…      # 부문 집합 이전 → 검색 칸 → 댓글 → 원칙
├── src/shared/authz/policy.ts    # divisionCodes 판정
├── src/modules/artifacts/        # 부문 집합, 평문 추출 등록, 댓글, 폐기 전파
└── src/modules/principles/
    ├── domain/                   # principle-body(zod), review(전원 승인·덮개), catalog-rank, principle-rules(TransitionRule)
    ├── application/              # 작성·편집·요청·결정·철회·폐기·순서·반출 명령, 목록·상세·카탈로그 조회, 이벤트 구독
    ├── infrastructure/           # Prisma 저장소
    └── presentation/             # principles.controller, comments.controller(커널), DTO
apps/api/test/integration/principles.int.spec.ts

apps/web/src/
├── app/(shell)/principles/
│   ├── page.tsx                  # 목록
│   ├── new/page.tsx
│   ├── catalog/page.tsx
│   ├── catalog/order/page.tsx
│   ├── catalog/print/page.tsx
│   └── [code]/
│       ├── page.tsx              # 상세(현재 버전)
│       ├── v/[versionNo]/page.tsx
│       ├── edit/page.tsx
│       ├── compare/page.tsx
│       └── print/page.tsx
├── features/principles/          # 편집기(마크다운·자동 저장·충돌), 검토 패널, 비교, 카탈로그, 인쇄
├── shared/ui/markdown/           # 안전 렌더러(목록·상세·댓글·인쇄 공용)
└── messages/ko.json              # principles 네임스페이스
apps/web/e2e/principles.spec.ts
```

**Structure Decision**: 001 구조에 `principles` 모듈과 화면을 더한다. 웹의 마크다운 렌더러와 댓글 스레드는 다른 영역도
쓰므로 각각 `shared/ui/markdown`, `features/comments`에 둔다. 사이드바에 "원칙" 그룹(목록·카탈로그)을 더하고, "새로
만들기" 메뉴에 원칙을 연다.

## 구현 순서

스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다.

1. 커널 확장(Foundational)
   - `ArtifactDivision` 마이그레이션과 정책·목록·검색 변경. 001 통합 테스트 전부 통과 확인
   - 평문 검색 칸, 댓글, 폐기 전파
2. US1 작성
   - `principle@1` 본문, 영역 쓰기 권한, 편집자 기록, 자동 저장·충돌
   - 새로 만들기·편집 화면, 마크다운 렌더러
3. US2 검토·승인
   - 검토 요청·검토자 추가·결정·철회, 전원 승인 규칙, 자격 상실 처리, 댓글 화면
4. US3 조회·인용
   - 목록 필터·검색, 상세(버전 이력·참조 양방향), 버전 주소, 비교, 인용 복사, ⌘K
5. US4 개정·폐기·대체
6. US5 카탈로그·순서·인쇄 반출
7. US6 할 일·알림 연결(각 스토리에서 만든 이벤트를 inbox 종류로 정리)
8. Polish
   - seed(원칙·300개 성능용·참조 시험), 접근성, 문구, quickstart 시나리오

## Complexity Tracking

헌장 위반 없음. 커널 변경(부문 집합)은 권한을 넓히지 않는 일반화이며 ADR-0019에 기록한다.
