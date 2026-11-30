# Implementation Plan: 아키텍처 컴플라이언스 평가 (Architecture Compliance)

**Branch**: `006-architecture-compliance` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-architecture-compliance/spec.md`

## Summary

다섯 번째이자 마지막 업무 영역인 아키텍처 컴플라이언스 평가를 만든다.

- 관리자·아키텍트가 평가 회차(정기, 기본 반기)를 열고 대상 시스템마다 평가(`CMP-NNNN`)를 배정한다. 회차 없는 수시 평가도 연다.
- 평가표 항목(원칙·기준선 근거, 버전 고정)마다 다음 순서로 평가한다.
  1. 수행팀이 자가 점검하고 제출한다.
  2. 시스템 부문 아키텍트가 판정한다(준수·미준수·예외 승인·해당 없음).
- 사용 기술(ADR·리뷰에서 초기값)을 기준선과 자동 대조해 `B-n` 항목을 더한다.
- 리뷰 체크리스트 응답·지적사항과 ADR 예외를 증빙으로 인용한다.
- 단계 결재(ADR-0022)로 확정하면 준수율·등급이 잠긴다. 예외 승인 항목이 있으면 상태는 "예외 승인"이다.
- 미준수 항목의 시정 조치와 예외 만료를 추적한다.
- 그 밖에 다음을 제공한다.
  - 현황판(부문·회차)과 시스템 추이
  - 목록·상세·인용·⌘K
  - 재검토 필요
  - 할 일·알림
  - 반출
  - 영업에게는 결과만 보인다.

기술적으로 하는 일은 다음과 같다.

- `compliance` 모듈을 새로 둔다.
- 커널에 다음을 더한다([contracts/kernel-changes.md](contracts/kernel-changes.md)).
  - 증빙 참조 종류
  - 검토 공통에 승인 상태 선택(`waived`)과 결재자 제외 훅
- 리뷰·ADR 모듈에 공개 조회 서비스를 하나씩 더한다.
- 정책에 영업의 CMP 읽기 좁힘을 더한다.
- Vercel Cron 하나를 더한다.

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS (001~005와 같음)

**Primary Dependencies**: 001~005와 같다. 새 의존성은 없다.

- 평가표 편집: 기존 `@dnd-kit`
- 비교: `diff`
- 현황판 그래픽: 기존 SVG·CSS 애니메이션

**Storage**: PostgreSQL(Supabase 도쿄). 마이그레이션은 0023부터다.

1. `reference_relation` enum에 `evidence` 추가
2. `compliance_template`, `compliance_template_version`, `compliance_approval_line_version`, `compliance_campaign`, `compliance_campaign_target`
3. `compliance_assessment`, `compliance_version`, `compliance_ground_item`, `compliance_citation`
4. `compliance_judgment`, `compliance_judgment_ground`, `compliance_exception`, `compliance_action`, `compliance_action_event`

**Testing**:

- Vitest 단위
  - `cmp@1` 검증
  - 자가 점검·판정 규칙
  - 기준선 대조 번호 맞춤
  - 준수율·등급(`scoreOf`)
  - 예외 기한
  - 시정 조치 전이
  - 사전 검사
- Testcontainers 통합(실제 PostgreSQL)
  - 인가 실패
  - 영업 가림
  - 자가 점검 잠금·보완 요청
  - 역할별 저장 범위
  - 회차 시작 멱등
  - 단계 결재 + 예외 결재자 요건
  - waived 승인
  - 승인 직전 재검사
  - 재검토 전파(근거·증빙)
  - 기한 cron 멱등
  - 002~005 검토 회귀
- Playwright + axe E2E: 회차 시작 → 자가 점검 제출 → 판정(미준수·예외) → 시정 조치 → 2단계 결재 → 예외 승인·등급 → 영업 결과만. 헌장 IV의 "컴플라이언스 평가 E2E"를 포함한다.

**Target Platform**: Vercel Pro(`hnd1`), Supabase 도쿄. Cron 1개를 추가한다(`20 23 * * *`).

**Project Type**: 웹 애플리케이션(001 모노레포에 모듈·화면 추가)

**Performance Goals**:

- 평가 3,000·시스템 200·회차 20에서 목록 필터·검색과 현황판이 2초 이내다(SC-003).
- 회차 시작(시스템 30개)은 한 요청에서 5초 이내다(SC-002).
- 다음 단계 결재자의 할 일은 승인과 같은 트랜잭션에서 만든다(SC-007).
- 자동 저장 p95는 500ms 이하다(항목 50 + 기준선 대조 30, 본문 약 120KB).

**Constraints**:

- 커널과 다른 모듈은 공개 API로만 쓴다(ADR-0004).
  - 기준선: `BaselineConformance`
  - 리뷰: `ReviewEvidence`
  - ADR: `AdrExceptions`
- 원칙·기준선·ADR·리뷰의 검토 API·응답·할 일 종류는 바꾸지 않는다(새 훅은 선택).
- 001 FR-014 역할표는 넓히지 않는다. 결재자는 아키텍트이고, 영업은 좁힌다.
- 리뷰 게이트와 독립이다. 평가 결과가 게이트 결재를 막지 않는다(spec 확정).

**Scale/Scope**:

- 규모
  - 평가 수천 건
  - 평가표 항목 최대 50
  - 기준선 대조 항목 최대 수십
  - 결재 단계 최대 5
  - 시정 조치는 평가당 수십
- 화면
  - 현황판
  - 평가 목록
  - 평가 상세(결재 진행·항목·기준선 대조·사용 기술·예외·시정 조치)
  - 자가 점검 편집
  - 판정 편집
  - 버전·회차 비교
  - 인쇄(평가·회차 요약)
  - 회차 목록·상세(대상 배정)
  - 시스템 컴플라이언스 탭
  - 관리(평가표·결재선 틀)

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 응답·판정·예외는 버전 본문(승인본 불변, C2). 평가표 버전 고정(C4). 근거는 커널 `grounds` 참조, 증빙은 `evidence` 참조로 버전 고정·양방향(C6·C7). 결과는 승인 시점 값(C4·C11). 시정 조치 이력 테이블. 모든 변경 감사(FR-049) |
| II 보안·접근 통제 | 통과 | 서버가 역할별 저장 범위 강제(C5). 단계 요건·자기 승인 금지·자가 점검 담당 제외(C10). 예외 결재자 요건(C10). 영업은 정책 거부 + Progress 응답(C15). 반출 권한·워터마크(C21) |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml). RFC 9457 문제 유형(`self-check-locked`, `self-check-pending`, `assessment-stale`, 기존 `not-ready`·`not-your-turn`). 생성 클라이언트 |
| IV 테스트 규율 | 통과 | 점수 계산·상태 규칙 단위 테스트(헌장 "점수 계산" 명시). 실제 PostgreSQL 통합(인가 실패·영업 가림). 컴플라이언스 평가 E2E(헌장 명시) + axe. 002~005 회귀 |
| V 단순성 | 통과 | 새 의존성 없음. 결재는 공통 모듈 선택 훅(C10). 평가표는 산출물이 아닌 버전 행. 조회용 행은 승인 시점에만, 집계 테이블 없음(C12). 설정값은 상수(C19). 리뷰 템플릿·지적사항과 공통화하지 않음(C1·C14) |
| VI 한국어·접근성 | 통과 | `ko.json` `compliance` 네임스페이스. 등급·준수율·진행률은 글로도 읽힘. 항목 응답 키보드 조작. axe 라이트·다크 |
| VII AI 준비성 | 통과 | `CMP-…@vN`, `K-n`·`B-n`·`A-n` 인용. 자가 점검·판정·예외·증빙·사용 기술·결과를 구분된 구조로 보관(FR-051) |
| 서버리스 제약 | 통과 | 상태 없는 요청. 회차 시작은 요청 안에서 끊어 처리하고 멱등(C16). Cron 멱등(C17). 브라우저 인쇄 |
| 낙관적 락 | 통과 | 자가 점검·판정 저장 `If-Match`(같은 버전 etag). 409 충돌 대화상자(공용) |
| 자동 스캔 범위 밖 | 통과 | 등록된 사용 기술 기준 대조만(C9). 스캔·외부 도구 없음 |
| 설계 방법론 | 통과 | `compliance` = BC, 4계층. 모듈 간은 공개 서비스·커널 이벤트 |
| 기술 결정 기록 | 통과 | 검토 공통 선택 훅은 ADR-0022 범위. `evidence` 참조 종류는 001 데이터 모델의 "증빙" 종류 구현이라 새 ADR 없음(kernel-changes에 기록) |

## Project Structure

### Documentation (this feature)

```text
specs/006-architecture-compliance/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── openapi.yaml
│   └── kernel-changes.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
apps/api/
├── prisma/schema/
│   ├── artifacts.prisma            # ReferenceRelation.evidence
│   └── compliance.prisma           # Template·Version·ApprovalLine·Campaign·Target·Assessment·ComplianceVersion·
│                                   # GroundItem·Citation·Judgment·JudgmentGround·Exception·Action·ActionEvent
├── prisma/migrations/0023_… ~
├── src/shared/authz/policy.ts      # CMP 영업 읽기 좁힘
├── src/modules/artifacts/          # CMP 일반 생성 차단, evidence 관계
├── src/modules/reviews/            # approvedStatus?, excludedReviewers?, in_review → waived
├── src/modules/gate-reviews/       # ReviewEvidence 공개 서비스
├── src/modules/decisions/          # AdrExceptions 공개 서비스
├── src/modules/search/             # CMP 검색(영업은 ID·제목)
└── src/modules/compliance/
    ├── domain/                     # cmp-body(zod), self-check·judgment 규칙, baseline-items(번호 맞춤), score, exception
    │                               # (기한), action(전이), readiness
    ├── application/                # templates(관리), campaigns(시작·대상), writer(자가 점검·판정·기술·근거·인용 동기화·
    │                               # 재평가·폐기), profile(단계·승인 상태·재검사·결과), actions, evidence(후보), views(상세·
    │                               # Progress), queries(목록), dashboard, system-view, exports, deadlines(cron), listeners
    ├── infrastructure/             # Prisma 저장소
    └── presentation/               # assessments·actions·campaigns·templates·dashboard 컨트롤러, cron, DTO
apps/api/test/integration/compliance.int.spec.ts
apps/api/scripts/seed-compliance.ts # 기본 평가표·결재선 틀, demo, perf
apps/api/vercel.json                # cron 추가

apps/web/src/
├── app/(shell)/compliance/
│   ├── page.tsx                    # 현황판
│   ├── assessments/page.tsx        # 목록
│   ├── campaigns/page.tsx          # 회차 목록
│   ├── campaigns/[id]/page.tsx     # 회차 상세·대상 배정·시작
│   └── [code]/
│       ├── page.tsx                # 상세
│       ├── v/[versionNo]/page.tsx
│       ├── self-check/page.tsx     # 자가 점검 편집
│       ├── judge/page.tsx          # 판정 편집
│       └── compare/page.tsx
├── app/(shell)/systems/[id]/compliance/page.tsx
├── app/(print)/compliance/[code]/print/page.tsx
├── app/(print)/compliance/campaigns/[id]/print/page.tsx
├── app/(shell)/admin/compliance-templates/
├── features/compliance/            # 항목 응답 표(자가 점검·판정 나란히), 기준선 대조 패널, 사용 기술 편집,
│                                   # 증빙 후보 서랍, 예외 입력, 시정 조치 패널·폼, 등급 게이지, 현황판 그래픽,
│                                   # 회차 배정 표, 사전 검사 패널
└── messages/ko.json                # compliance 네임스페이스
apps/web/e2e/compliance.spec.ts
```

**Structure Decision**: 001~005 구조에 `compliance` 모듈과 화면을 더한다.

- 공통 편집·검토 UI(`shared/review`)는 그대로 쓴다: 단계 결재자 지정·진행 레일·재검토 필요 패널. 기준선 대조는 005의 사전 검사 패널 모양을 따른다.
- 사이드바에 "컴플라이언스" 그룹(현황판·평가·회차)을 더한다. 주 버튼은 회차 화면에서 "새 회차", 시스템 화면에서 "수시 평가"다.
- 화면은 기존 디자인 표준과 사용자 취향을 따른다.
  - 디자인 표준: 이미지 헤더, 한 줄 툴바, 번호 페이지네이션, 투명 표, 로딩 가이드 `docs/guides/loading-states.md`
  - 사용자 취향: 편집형 타이포그래피 + 움직임 있는 그래픽, 카드 격자 지양
- 그래픽 요소
  - 현황판: 부문별 등급 분포 띠와 준수율 게이지(애니메이션 채움)
  - 시스템 화면: 회차 추이 선
  - 평가 상세 머리: 원형 준수율 다이얼

## 구현 순서

스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다. 운영 마이그레이션이 필요한 단계는 운영 DB 적용을 확인한 뒤에만 `main`에 push한다.

1. Foundational
   - 커널 `evidence` 관계
   - 검토 공통 훅(`approvedStatus`·`excludedReviewers`·waived 전이) + 002~005 회귀
   - 정책 영업 좁힘·CMP 일반 생성 차단
   - 평가표·결재선 틀·회차 테이블과 시드
   - `ReviewEvidence`·`AdrExceptions` 공개 서비스
2. US1 회차·배정: 회차 생성·대상·시작(멱등), 평가 생성(근거 참조 복사), 수시 평가, 담당 지정
3. US2 자가 점검·판정: `cmp@1`, 역할별 저장, 제출·보완 요청, 판정 규칙, 차이 표시
4. US4 기준선 대조: 사용 기술 초기값·편집, `B-n` 맞춤, 예외 후보
5. US3 증빙: 후보 조회, 인용 동기화(`evidence`), 현재 상태 표시, 리뷰·ADR 역방향 표시
6. US5 결재·점수: 사전 검사, 단계 결재 프로필, 예외 결재자 요건, 승인 재검사, waived, `scoreOf`·결과 저장·조회용 행
7. US6 시정 조치·예외: 조치 생성·전이·시정 완료, 예외 행·다음 평가 미리 채우기
8. US7 조회: 목록·상세·영업 Progress·현황판·시스템 화면·인용·⌘K·비교·인쇄·원칙·기준선 역조회
9. US9 관리: 평가표·결재선 틀 관리 화면
10. US8 재검토: 근거·증빙 변경 전파 확인·재검토 완료·재평가·평가표 근거 변경 할 일
11. US10 할 일·알림: 종류 정리, 기한 cron
12. Polish
    - 시연·성능 seed
    - 접근성
    - 문구
    - quickstart
    - 성능 기록
    - 헌장 IV E2E
    - 홈 화면의 CMP 줄·할 일 연결

## Complexity Tracking

| 추가 복잡도 | 필요한 이유 | 더 단순한 대안을 버린 이유 |
| --- | --- | --- |
| 커널 `evidence` 참조 종류 + 세부 인용 테이블 | FR-017·FR-018: 증빙의 버전 고정·양방향 조회·재검토 전파 | `relates` 재사용은 근거·증빙 구분이 없고, (from, to, relation) 고유 때문에 같은 ADR을 근거·증빙으로 함께 인용 불가 |
| 검토 공통 선택 훅 2개 + waived 전이 | FR-025(예외 승인 상태), FR-028(자가 점검 담당 결재 금지) | 컴플라이언스가 결재를 따로 구현하면 단계·자기 승인·자격 상실·철회 규칙이 세 벌이 됨 |
| 승인 시점 조회용 행(judgment·ground·exception) | FR-043 미준수 상위 근거, FR-047 역조회, FR-026 만료 추적, SC-003 2초 | 승인본 본문 jsonb를 매번 펼쳐 집계하면 3,000건 규모에서 느리고 SQL이 본문 구조에 묶임 |
| 영업 전용 Progress 응답 + 정책 좁힘 | FR-041·SC-008: 내용 0건 노출 | 같은 DTO 필드 가림은 새 필드 추가 시 샐 위험(005 R8과 같음) |
| Vercel Cron 추가 | 마감·기한·만료 "1회" 알림(FR-026·FR-048) | 요청 시점 계산만으로는 알림을 보낼 수 없음 |
