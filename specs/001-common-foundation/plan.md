# Implementation Plan: 공통 기반 (Common Foundation)

**Branch**: `001-common-foundation` | **Date**: 2026-11-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-common-foundation/spec.md`

## Summary

5개 거버넌스 영역이 함께 쓰는 기반을 만든다. 범위는 다음과 같다.

- 회사 이메일 인증 코드 가입·로그인, 관리자 비상 코드, DB 세션(2시간 무활동·최대 12시간)
- 사업부문별 역할 부여와 서버 측 권한 판정
- 산출물 커널(ID·버전·상태·참조·불변 규칙)
- 공통 분류·태그
- 추가만 가능한 감사 이력
- 앱 셸(사이드바, 상단 바, ⌘K, 할 일·알림, 테마)

기술적으로는 pnpm 모노레포에 NestJS API와 Next.js 웹을 두고 Vercel 프로젝트 2개로 배포한다. 웹이 `/api`를
rewrite해 쿠키를 같은 출처로 유지한다. 권한·상태 규칙은 순수 도메인 함수로 두어 단위 테스트한다. 감사 불변성은 DB
트리거로 강제한다.

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS

- typescript-eslint가 6.0까지만 지원해 TypeScript 7은 쓰지 않는다

**Primary Dependencies**:

- API: NestJS 12, `@nestjs/swagger`, `@scalar/nestjs-api-reference`, `class-validator`, Prisma +
  `@prisma/adapter-pg`, Resend SDK
- Web: Next.js 16 App Router, React 19, Tailwind CSS 4, shadcn/ui, TanStack Query 5, React Hook Form + zod,
  `next-intl`, `openapi-fetch`

**Storage**: PostgreSQL(Supabase 도쿄, 트랜잭션 풀러, ADR-0014). 확장은 `citext`, `pg_trgm`

**Testing**:

- Vitest 5 + SWC(데코레이터 메타데이터): 도메인 단위
- Vitest + Testcontainers PostgreSQL + supertest: API 통합
- Playwright + `@axe-core/playwright`: E2E·접근성

**Target Platform**: Vercel Pro 서버리스(Fluid compute, 함수 리전 `hnd1`), Supabase 도쿄 리전, 최신 Chrome·Edge·Safari

**Project Type**: 웹 애플리케이션(API + 웹, 모노레포)

**Performance Goals**:

- 전역 검색 1초 이내(SC-007)
- 권한 변경 다음 요청 반영(SC-003)
- 재검토 전파 1분 이내(SC-005)
- 일반 API p95 500ms 이하

**Constraints**:

- 함수 요청 본문 4.5MB. 001에는 파일 업로드가 없다.
- 상주 프로세스·인메모리 상태 금지
- 메일 도착 95%가 1분 이내(SC-001)

**Scale/Scope**:

- 사용자 수백 명(TI팀 + 4개 사업부문)
- 산출물 수천~수만 건
- 화면: 가입·로그인, 앱 셸, 사용자 관리, 분류 관리, 감사 이력, 할 일·알림

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 감사 트리거·INSERT 전용 역할(R8), 승인 시각 기준 본문 불변·DB 트리거, 버전 고정 참조, 재검토 필요는 상태가 아닌 표시(R9), 물리 삭제 없음 |
| II 보안·접근 통제 | 통과 | 회사 도메인만, 비밀번호 없음, 코드 HMAC 저장·브라우저 결합(R4), 비상 코드도 비밀번호 없이(R16), 교체 가능한 인증(`AuthIdentity`), 서버 RBAC + 부문 격리(R6), 비밀값 환경 변수 |
| II 반출 워터마크 | 해당 없음 | 반출 기능은 영역 spec에서 만든다. 001은 권한만 정의 |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml), `whitelist`/`forbidNonWhitelisted`, RFC 9457, 생성 클라이언트, Scalar |
| IV 테스트 규율 | 통과 | 정책·상태·버전·코드 규칙 단위 테스트, 실제 PostgreSQL 통합 테스트(인가 실패 포함), E2E. 상태 전이 핵심 워크플로 E2E는 영역 spec |
| V 단순성 | 통과 | Redis·검색 엔진·Outbox 없음. DB만으로 제한·검색·전파 처리 |
| VI 한국어·접근성 | 통과 | `next-intl` ko, KST 표시·UTC 저장, Radix 기반 키보드 조작, axe 검사 |
| VII AI 준비성 | 통과 | 안정 ID·버전 인용, 공통 분류, 스키마 검증된 JSONB 본문(R11), 참조 관계 |
| 서버리스 제약 | 통과 | DB 세션, 풀링 연결, 상태 없는 요청 |
| 낙관적 락 | 통과 | `ArtifactVersion.version`, 메타데이터 `If-Match`, 409 |
| 설계 방법론 | 통과 | 모듈 = BC, 4계층, `domain`은 프레임워크 import 금지, 경량 CQRS, 이벤트는 프로세스 내 |
| 기술 결정 기록 | 통과 | ADR-0008(배포·외부 서비스), ADR-0009(세션·권한·공통 모듈 보완), ADR-0010(인증 보강) 추가 |

미결 사항(게이트 아님)

- designbookmark 라이선스 확인 전에는 원본 코드를 복사하지 않는다(R15).
- 외부 서비스(Vercel, Neon, Resend) 사용에 대한 사내 보안 승인과 발신 도메인 DNS 설정은 배포 전에 받는다.

## Project Structure

### Documentation (this feature)

```text
specs/001-common-foundation/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── openapi.yaml
│   └── kernel.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/
├── api/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/openapi.json
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── shared/
│   │   │   ├── authz/
│   │   │   ├── problem/
│   │   │   ├── request-context/
│   │   │   ├── prisma/
│   │   │   └── config/
│   │   └── modules/
│   │       ├── auth/
│   │       │   ├── domain/
│   │       │   ├── application/
│   │       │   ├── infrastructure/
│   │       │   └── presentation/
│   │       ├── users/
│   │       ├── audit/
│   │       ├── artifacts/
│   │       ├── taxonomy/
│   │       ├── inbox/
│   │       └── search/
│   └── test/
│       ├── integration/
│       └── support/
└── web/
    ├── src/
    │   ├── app/
    │   │   ├── (auth)/
    │   │   ├── (shell)/
    │   │   └── layout.tsx
    │   ├── proxy.ts
    │   ├── features/
    │   │   ├── auth/
    │   │   ├── shell/
    │   │   ├── users/
    │   │   ├── taxonomy/
    │   │   ├── audit/
    │   │   └── inbox/
    │   ├── shared/
    │   │   ├── ui/
    │   │   ├── lib/
    │   │   └── styles/
    │   └── messages/
    └── e2e/
packages/
├── api-client/
└── config/
```

- `apps/api/src/modules/*`에는 auth와 같은 4계층 폴더가 모두 있다.
- `apps/api/src/shared/authz/`는 주체·권한 정책·인증 데코레이터다. auth와 users가 서로 의존하지 않도록 공유 커널에 둔다.
- API는 ES 모듈(`"type": "module"`)이다. NestJS 12가 ES 모듈 전용이고 Vercel 함수 로더가 CommonJS의 `require(ESM)`을 지원하지 않기 때문이다. 상대 경로 import에는 `.js`를 붙이고, 로컬 실행은 `node --import @swc-node/register/esm-register`를 쓴다.
- `apps/web/src/app/(auth)`는 가입·로그인, `(shell)`은 앱 셸 아래 화면이다.
- `apps/web/src/proxy.ts`는 세션 쿠키 유무로만 이동을 처리한다.
- `apps/web/src/shared/styles/`는 `docs/design/tokens.css`에서 옮긴다.
- `apps/web/src/messages/ko.json`이 화면 문구 리소스다.
- `packages/api-client`는 openapi-typescript로 생성한 타입과 openapi-fetch 클라이언트다.

**Structure Decision**: ADR-0001의 모노레포에 ADR-0004·0009의 모듈을 둔다. 공통 모듈 7개(auth, users, audit,
artifacts, taxonomy, inbox, search)를 만들고, attachments는 파일 업로드가 생기는 영역 spec에서 만든다. 웹은
ADR-0002의 Feature-based 구조를 따른다.

## 구현 순서

각 단계는 독립적으로 테스트할 수 있다. 우선순위는 spec의 P1 → P3 순서다. 스토리 하나가 끝날 때마다 `main` 위로
rebase해 fast-forward로 병합하고, 브랜치가 오래 떨어져 있지 않게 한다.

1. 모노레포 골격
   - pnpm 워크스페이스, 공유 설정, CI(타입·린트·테스트·명세 diff)
   - Vercel 프로젝트 2개, Neon 연결
2. API 기반
   - Problem Details 필터, 요청 `traceId`, 구조화 로그, 설정 검증
   - Prisma 초기 마이그레이션(확장, 감사 트리거, 승인 본문 불변 트리거), seed
3. US1 인증
   - 코드 발급·검증 도메인(챌린지 결합), MailSender(Resend·capture), 세션
   - 가입·로그인 화면
4. US2 역할·부문
   - 역할 부여·회수, 마지막 관리자 보호, 역할 부여 요청 알림, 비상 코드 발급
   - 사용자 관리 화면
5. US3 산출물 커널
   - ID 카운터, 버전·상태 Aggregate, 참조·재검토 표시 전파, 낙관적 락, 목록 조회
   - 시험용 seed 산출물
6. US4 감사 조회 화면과 API
7. US5 앱 셸
   - 사이드바, 상단 바, ⌘K 검색, 할 일·알림, 테마(쿠키 + 사용자 설정)
8. US6 분류
   - 기술 카테고리 관리, 태그 제안

## Complexity Tracking

헌장 위반 없음.
