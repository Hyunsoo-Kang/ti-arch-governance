---
description: "공통 기반 구현 작업 목록"
---

# Tasks: 공통 기반 (Common Foundation)

**Input**: `specs/001-common-foundation/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 도메인 규칙: 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패 포함)
- 주요 화면: E2E + axe

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별 phase로 나눈다. 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 다른 파일을 다루고 미완료 작업에 의존하지 않아 병렬 가능
- **[Story]**: US1~US6 (spec.md 사용자 스토리)

## Path Conventions

| 경로 | 내용 |
| --- | --- |
| `apps/api/src/modules/<모듈>/{domain,application,infrastructure,presentation}/` | API 모듈 |
| `apps/api/prisma/schema/*.prisma` | 모듈별 Prisma 다중 파일 스키마 |
| `*.spec.ts` | API 단위 테스트, 대상 파일 옆 |
| `apps/api/test/integration/*.int.spec.ts` | API 통합 테스트 |
| `apps/web/src/{app,features,shared}/` | 웹 |
| `apps/web/e2e/*.spec.ts` | E2E |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: 모노레포와 두 앱의 골격, 공통 도구

- [X] T001 pnpm 워크스페이스를 만든다: `package.json`(루트 스크립트 dev·typecheck·lint·test·test:int·test:e2e), `pnpm-workspace.yaml`(apps/*, packages/*), `.nvmrc`(22), `.gitignore`, `.editorconfig`
- [X] T002 [P] 공유 설정 패키지를 만든다: `packages/config/tsconfig.base.json`(`strict`, `noUncheckedIndexedAccess`), `packages/config/eslint.config.mjs`(`@typescript-eslint/no-explicit-any: error`), `packages/config/prettier.config.mjs`
- [X] T003 [P] NestJS 앱을 초기화한다: `apps/api/package.json`(패키지 이름 `api`), `apps/api/tsconfig.json`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/vitest.config.ts`
- [X] T004 [P] Next.js 앱을 초기화한다: `apps/web/package.json`(패키지 이름 `web`), `apps/web/next.config.ts`, `apps/web/tsconfig.json`, Tailwind 4, shadcn/ui 초기화(`apps/web/components.json`)
- [X] T005 [P] 생성 클라이언트 패키지를 만든다: `packages/api-client/package.json`, `packages/api-client/scripts/generate.ts`(openapi-typescript로 `apps/api/src/openapi.json`에서 `src/schema.d.ts` 생성), `packages/api-client/src/index.ts`(openapi-fetch 클라이언트)
- [X] T006 [P] 로컬 DB를 정의한다: `docker-compose.yml`(postgres 17, 포트 5432)과 `apps/api/.env.example`(quickstart.md 준비 항목의 변수 전부). `apps/web/.env.example`도 만든다
- [X] T007 [P] 모듈 경계 린트를 만든다: `apps/api/eslint.config.mjs`
  - `eslint-plugin-boundaries`로 모듈·계층 의존 방향을 검사하고, domain의 `@nestjs/*`·`@prisma/*`·다른 모듈 import는 `no-restricted-imports`로 막는다
  - 모듈 간 접근은 공개 `index.ts`만 허용
- [X] T008 [P] 웹 경계 린트를 만든다: `apps/web/eslint.config.mjs`(app → features → shared 단방향, feature 간 import 금지)
- [X] T009 [P] CI를 만든다: `.github/workflows/ci.yml`(install, typecheck, lint, test, test:int, openapi diff, prisma migrate diff, e2e)
- [X] T010 [P] Vercel 설정을 만든다(ADR-0008).
  - `apps/api/vercel.json`: 함수 리전 `sin1`(DB와 같은 싱가포르, research.md R1)
  - `apps/web/vercel.json`
  - `apps/web/next.config.ts`의 `rewrites`: `/api/:path*` → `${API_ORIGIN}/api/:path*`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 모든 스토리가 쓰는 설정·에러·DB·감사·세션·권한 정책·할 일·알림 쓰기

**⚠️ CRITICAL**: 이 phase가 끝나야 스토리 작업을 시작할 수 있다

### API 공통

- [X] T011 설정 스키마를 만든다: `apps/api/src/shared/config/config.schema.ts`
  - zod로 환경 변수를 검증하고 앱 시작 시 실패시킨다
  - 대상: `DATABASE_URL`(앱 역할 `app_rw`), `INTERNAL_PROXY_SECRET`, `ALLOWED_EMAIL_DOMAINS`, `BOOTSTRAP_ADMIN_EMAILS`, `AUTH_CODE_PEPPER`(32바이트 이상), `MAIL_DRIVER`(`resend`·`capture`), `RESEND_API_KEY`, `MAIL_FROM`, `ALLOWED_ORIGINS`
  - `NODE_ENV=production`에서 `MAIL_DRIVER=capture`면 시작을 거부한다
  - `MIGRATION_DATABASE_URL`(소유자 역할, 직접 연결)은 `apps/api/prisma.config.ts`에서만 읽는다(research.md R2)
- [X] T012 [P] 요청 컨텍스트를 만든다: `apps/api/src/shared/request-context/request-context.ts`(AsyncLocalStorage에 traceId·ip·subject 보관)와 `apps/api/src/shared/request-context/trace.middleware.ts`(`x-trace-id` 수신 또는 생성, 응답 헤더 반환). 클라이언트 주소는 `x-internal-proxy-secret`이 `INTERNAL_PROXY_SECRET`과 같을 때만 `x-client-ip` 값을 쓰고, 아니면 연결 주소를 쓴다(research.md R1)
- [X] T013 [P] 구조화 로그를 만든다: `apps/api/src/shared/logging/logger.ts`(pino, traceId 포함). 이메일·토큰·코드·쿠키 필드는 마스킹한다
- [X] T014 [P] RFC 9457 에러 처리를 만든다: `apps/api/src/shared/problem/problem.ts`(도메인 오류 → `type`·`status` 매핑)와 `apps/api/src/shared/problem/problem.filter.ts`
  - 응답 `application/problem+json`, `traceId` 포함, 스택·SQL 비노출
  - ValidationPipe 오류는 `errors[]`로 바꾼다
- [X] T015 앱 부트스트랩을 구성한다: `apps/api/src/main.ts`
  - 전역 `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`
  - 접두사 `/api/v1`, 쿠키 파서
  - `Origin` 검사 미들웨어(상태 변경 메서드, `ALLOWED_ORIGINS`, ADR-0009)
  - Scalar `/api/docs`(Production은 세션 필요, ADR-0003)
- [X] T016 [P] 명세 생성 스크립트를 만든다: `apps/api/scripts/openapi.ts`(앱을 띄우지 않고 문서 생성 → `apps/api/src/openapi.json`)와 `openapi:check`(diff 시 실패) 스크립트

### DB 기반

- [X] T017 Prisma 기반을 만든다.
  - `apps/api/prisma.config.ts`
  - `apps/api/prisma/schema/base.prisma`: datasource, generator, `citext`·`pg_trgm` 확장
  - `apps/api/src/shared/prisma/prisma.service.ts`: `@prisma/adapter-pg`, 풀링 URL
  - `apps/api/src/shared/prisma/transaction.ts`: 요청 범위 트랜잭션 헬퍼
- [X] T018 사용자·부문·역할·세션 스키마를 만든다: `apps/api/prisma/schema/identity.prisma`
  - data-model.md 기준 필드: `User.email`(citext 고유), `User.name`, `User.signupDivisionId`, `User.department`, `User.jobTitle`, `User.status`, `User.theme`, `Division.code`, `RoleAssignment.role`, `RoleAssignment.architectArea`, `RoleAssignment.divisionId`, `RoleAssignment.revokedAt`, `Session.tokenHash`, `Session.expiresAt`, `Session.lastSeenAt`, `Session.revokedAt`
  - 활성 부여 고유 부분 인덱스(data-model.md RoleAssignment 규칙)
- [X] T019 [P] 감사 스키마를 만든다: `apps/api/prisma/schema/audit.prisma`
  - data-model.md 기준 필드: `AuditEntry.id`(bigint identity), `AuditEntry.actorId`, `AuditEntry.actorEmail`, `AuditEntry.action`, `AuditEntry.targetType`, `AuditEntry.targetId`, `AuditEntry.before`, `AuditEntry.after`, `AuditEntry.traceId`
  - data-model.md의 인덱스 4개
- [X] T020 [P] 할 일·알림 스키마를 만든다: `apps/api/prisma/schema/inbox.prisma`
  - data-model.md 기준 필드: `WorkItem.assigneeId`, `WorkItem.kind`, `WorkItem.sourceArtifactId`, `WorkItem.reason`, `WorkItem.dueAt`, `WorkItem.doneAt`, `Notification.recipientId`, `Notification.kind`, `Notification.title`, `Notification.link`, `Notification.workItemId`, `Notification.readAt`
- [X] T021 초기 마이그레이션을 만든다: `apps/api/prisma/migrations/0001_foundation/migration.sql`
  - T018~T020 테이블과 `AuthIdentity`(User 관계 때문에 함께 만든다)
  - `audit_entry`의 UPDATE·DELETE·TRUNCATE 거부 트리거
  - 앱 역할 `app_rw`에 `audit_entry` INSERT·SELECT만 GRANT(R8)
- [X] T022 seed를 만든다: `apps/api/prisma/seed.ts`. `Division.code` 5개와 이름·순서(data-model.md Division)를 멱등 upsert한다
- [X] T023 산출물 스키마를 만든다: `apps/api/prisma/schema/artifacts.prisma`
  - data-model.md 기준 필드
    - Artifact: `Artifact.code`, `Artifact.type`, `Artifact.architectArea`, `Artifact.divisionId`, `Artifact.authorId`, `Artifact.ownerId`, `Artifact.lifecycle`, `Artifact.latestVersionNo`, `Artifact.approvedVersionNo`, `Artifact.searchTitle`, `Artifact.approvedTitle`, `Artifact.version`
    - ArtifactVersion: `ArtifactVersion.versionNo`, `ArtifactVersion.status`, `ArtifactVersion.title`, `ArtifactVersion.summary`, `ArtifactVersion.body`, `ArtifactVersion.bodySchema`, `ArtifactVersion.version`, `ArtifactVersion.approvedBy`, `ArtifactVersion.approvedAt`, `ArtifactVersion.needsReviewSince`, `ArtifactVersion.supersedesVersionId`
    - ArtifactParticipant: `(versionId, userId)` PK
    - ArtifactReference: `ArtifactReference.fromVersionId`, `ArtifactReference.toArtifactId`, `ArtifactReference.toVersionNo`, `ArtifactReference.relation`, `ArtifactReference.needsReview`, `ArtifactReference.flaggedAt`
    - IdCounter: `IdCounter.type`, `IdCounter.architectArea`, `IdCounter.next`
  - 마이그레이션 `apps/api/prisma/migrations/0002_artifacts/migration.sql`
    - `approvedAt`이 있는 버전의 title·summary·body UPDATE 거부 트리거
    - `searchTitle`·`approvedTitle` trigram GIN 인덱스
- [X] T024 [P] 통합 테스트 기반을 만든다.
  - `apps/api/test/support/db.ts`: Testcontainers PostgreSQL, 마이그레이션 적용, 테스트마다 TRUNCATE(감사 테이블은 트리거를 끄는 전용 역할로. 이 역할은 테스트 컨테이너 안에서만 만들고 마이그레이션에 넣지 않는다)
  - `apps/api/test/support/app.ts`: Nest 앱 + supertest
  - `apps/api/test/support/session.ts`: 테스트용 사용자·역할·세션 직접 생성 후 쿠키 반환
  - `apps/api/vitest.int.config.ts`

### 감사

- [X] T025 [P] 감사 쓰기 테스트를 쓴다: `apps/api/test/integration/audit-immutability.int.spec.ts`
  - 기록이 업무 트랜잭션과 함께 커밋·롤백되는지 확인한다
  - 앱 역할의 UPDATE·DELETE·TRUNCATE가 실패하는지 확인한다(SC-006)
- [X] T026 감사 모듈 쓰기를 만든다.
  - `apps/api/src/modules/audit/application/audit-recorder.ts`: `record(action, target, before, after)`. 행위자·traceId·ip는 컨텍스트에서 채운다
  - `before`·`after`의 민감 키(`token`, `code`, `codeHmac`, `tokenHash`)는 제거한다
  - `apps/api/src/modules/audit/infrastructure/prisma-audit.repository.ts`
  - `apps/api/src/modules/audit/index.ts`

### 세션·주체·권한 정책

- [X] T027 [P] 권한 정책 단위 테스트를 쓴다: `apps/api/src/shared/authz/policy.spec.ts`
  - contracts/kernel.md 권한 정책 표의 모든 행: 비활성, admin, auditor, 역할 미지정, 부문 역할, 영업, 작성자(FR-011), 겸직, 영역 승인, 승인 전 버전(FR-015a), 반출(`artifact.export`)
  - "재검토 필요" 표시가 붙은 승인 버전이 영업·역할 미지정에게 계속 보이는지
  - FR-014 표의 역할별 허용·거부
- [X] T028 권한 정책을 만든다.
  - `apps/api/src/shared/authz/subject.ts`: 주체 타입(모든 모듈이 쓰므로 공유 커널에 둔다)
  - `apps/api/src/shared/authz/actions.ts`: 행위 목록(`artifact.export` 포함)
  - `apps/api/src/shared/authz/policy.ts`: `authorize(subject, action, resource)`, `visibleScope(subject, action)` → 부문 코드 목록·작성자 조건·승인만 여부·승인 전 버전 조건. 프레임워크 import 없음
- [X] T029 [P] 세션 토큰 단위 테스트를 쓴다: `apps/api/src/modules/auth/domain/session.spec.ts`(2시간 무활동 만료, 12시간 절대 만료, 1분 단위 갱신 판정, 자동 요청은 갱신하지 않음, 폐기된 세션 거부)
- [X] T030 세션 도메인을 만든다: `apps/api/src/modules/auth/domain/session.ts`
  - `Session.expiresAt`·`Session.lastSeenAt`·`Session.revokedAt` 판정(data-model.md Session)
  - 토큰 생성(256비트)과 SHA-256 해시로 `Session.tokenHash`를 만든다
- [X] T031 세션 저장소를 만든다: `apps/api/src/modules/auth/infrastructure/prisma-session.repository.ts`(생성, 해시 조회, lastSeen 갱신, 사용자 전체 폐기)
- [X] T032 인증 가드를 만든다.
  - `apps/api/src/modules/auth/presentation/session.guard.ts`
    - `tig_session` 쿠키 → 세션 → `User.status` 활성 확인 → 활성 RoleAssignment로 주체 구성 → 요청 컨텍스트에 저장
    - `@Public()` 데코레이터는 예외
    - `x-passive: 1` 헤더가 있는 GET 요청은 `Session.lastSeenAt`을 갱신하지 않는다(research.md R5)
  - `apps/api/src/shared/authz/current-subject.decorator.ts`, `apps/api/src/shared/authz/public.decorator.ts`
  - `apps/api/src/modules/auth/index.ts`(세션 서비스·쿠키 공개)
- [X] T033 [P] 쿠키 헬퍼를 만든다: `apps/api/src/modules/auth/presentation/session-cookie.ts`(`HttpOnly; Secure; SameSite=Lax; Path=/`, 개발 환경만 Secure 해제)

### 이벤트와 할 일·알림 쓰기

- [X] T034 inbox 쓰기 서비스를 만든다.
  - `apps/api/src/modules/inbox/application/inbox.service.ts`: `addWorkItem`, `completeWorkItems`, `notify`(contracts/kernel.md)
  - `apps/api/src/modules/inbox/infrastructure/prisma-inbox.repository.ts`
  - `apps/api/src/modules/inbox/index.ts`
- [X] T035 이벤트 디스패처를 만든다: `apps/api/src/shared/events/in-process-dispatcher.ts`(같은 트랜잭션 안에서 구독자 실행, ADR-0009)

### 웹 공통

- [X] T036 [P] 디자인 토큰을 이식한다: `docs/design/tokens.css` → `apps/web/src/shared/styles/tokens.css`. `apps/web/src/app/globals.css`에서 Tailwind 테마와 shadcn 변수에 연결한다(ADR-0006)
- [X] T037 [P] i18n을 설정한다: `apps/web/src/i18n/request.ts`(next-intl, 로케일 ko 고정), `apps/web/src/messages/ko.json`(공통 문구, 오류 type별 문구)
- [X] T038 [P] API 클라이언트를 만든다.
  - `apps/web/src/shared/lib/api/server.ts`: 서버 컴포넌트용. 요청 쿠키 전달, `API_ORIGIN`
  - `apps/web/src/shared/lib/api/client.ts`: 브라우저용. 같은 출처 `/api/v1`
  - `apps/web/src/shared/lib/api/problem.ts`: Problem → ko 메시지 매핑
- [X] T039 [P] 쿼리 기반을 만든다: `apps/web/src/shared/lib/query/provider.tsx`(TanStack Query, 401 시 로그인 이동)
- [X] T040 [P] 시간 표시를 만든다: `apps/web/src/shared/lib/datetime.ts`(UTC → KST 표시) 및 테스트 `apps/web/src/shared/lib/datetime.spec.ts`
- [X] T041 [P] 상태 배지를 만든다: `apps/web/src/shared/ui/status-badge.tsx`(ADR-0006 상태 표의 레이블·아이콘·색, `ArtifactVersion.status` 7종과 "재검토 필요" 표시)

**Checkpoint**: 설정·에러·DB·감사·세션 가드·권한 정책·할 일 쓰기가 준비됐다

---

## Phase 3: User Story 1 - 회사 이메일로 가입하고 인증 코드로 로그인한다 (Priority: P1) 🎯 MVP

**Goal**: 회사 이메일 가입, 6자리 코드 로그인, 로그아웃, 세션 만료, 부문 격리 확인

**Independent Test**: quickstart.md 시나리오 1~4, 7, 15

### Tests for User Story 1

- [X] T042 [P] [US1] 인증 코드 단위 테스트를 쓴다: `apps/api/src/modules/auth/domain/verification-code.spec.ts`
  - 10분 만료, 1회 사용, 5회 시도 초과 무효, 같은 챌린지로 재요청 시 이전 무효
  - 이메일당 1분 1회·1시간 5회, 접속 주소당 1시간 20회 발송 제한, 상수 시간 비교
  - 챌린지가 다르면 확인 거부, 다른 챌린지의 재요청·실패가 기존 코드와 시도 횟수에 영향 없음(FR-002d)
  - 비상 코드 설정 시 시도 횟수 초기화·30분 연장
- [X] T043 [P] [US1] 이메일 도메인 단위 테스트를 쓴다: `apps/api/src/modules/auth/domain/email-domain.spec.ts`(대소문자, 하위 도메인 불허, 복수 도메인)
- [X] T044 [P] [US1] 인증 API 통합 테스트를 쓴다: `apps/api/test/integration/auth.int.spec.ts`
  - contracts/openapi.yaml `/auth/*` 응답 코드 전부
  - 외부 도메인 403 + 감사 기록, 이미 가입 409, 미가입 404, 429 + `Retry-After`
  - 만료·재사용·5회 실패 400, 성공 시 `Set-Cookie`
  - 코드 요청 시 `tig_challenge` 쿠키 발급, 쿠키 없이 또는 다른 쿠키로 확인하면 400
  - 2시간 무활동·12시간 경과 후 401, `x-passive` 요청만 보낸 세션도 2시간 뒤 401
  - 로그아웃 후 401, 비활성 사용자 세션 401
  - `BOOTSTRAP_ADMIN_EMAILS` 가입 시 admin 부여
  - FR-004의 감사 행위 5종
- [X] T045 [P] [US1] (산출물 조회 API가 생기는 US3 T097 이후 실행) 부문 격리 통합 테스트를 쓴다: `apps/api/test/integration/isolation.int.spec.ts`(금융 사용자가 항공 산출물 단건 조회 → 404, 본문 미포함, 거부마다 감사 기록. 산출물은 테스트 헬퍼로 직접 삽입)
- [X] T046 [P] [US1] 가입·로그인 E2E를 쓴다: `apps/web/e2e/auth.spec.ts`(capture 메일함에서 코드 읽기, 외부 도메인 안내, 잘못된 코드, 로그아웃, axe 검사)

### Implementation for User Story 1

- [X] T047 [P] [US1] 인증 수단·코드 스키마를 만든다: `apps/api/prisma/schema/auth.prisma`
  - `AuthIdentity.provider`, `AuthIdentity.subject`(`(provider, subject)` 고유)
  - `VerificationCode.email`, `VerificationCode.purpose`, `VerificationCode.codeHmac`, `VerificationCode.challengeHash`, `VerificationCode.issuedBy`, `VerificationCode.signupPayload`, `VerificationCode.expiresAt`, `VerificationCode.attempts`, `VerificationCode.consumedAt`, `VerificationCode.invalidatedAt`, `VerificationCode.requestIp`, `(email, createdAt desc)`·`(requestIp, createdAt desc)` 인덱스(data-model.md)
  - 마이그레이션 `apps/api/prisma/migrations/0003_auth/migration.sql`. `captured_mail`(개발 전용) 테이블도 포함한다
- [X] T048 [P] [US1] 이메일 도메인 규칙을 만든다: `apps/api/src/modules/auth/domain/email-domain.ts`(`User.email` 정규화·허용 도메인 판정)
- [X] T049 [P] [US1] 인증 코드 도메인을 만든다: `apps/api/src/modules/auth/domain/verification-code.ts`(유효성·시도·제한·챌린지 일치 판정, 비상 코드 설정, data-model.md VerificationCode)와 `apps/api/src/modules/auth/domain/code-hasher.port.ts`
- [X] T050 [P] [US1] HMAC 어댑터를 만든다: `apps/api/src/modules/auth/infrastructure/hmac-code-hasher.ts`(`crypto.randomInt` 6자리, HMAC-SHA256 with `AUTH_CODE_PEPPER`, `timingSafeEqual`)
- [X] T051 [P] [US1] 메일 포트와 어댑터를 만든다.
  - `apps/api/src/shared/mail/mail-sender.port.ts`
  - `apps/api/src/shared/mail/resend-mail-sender.ts`
  - `apps/api/src/shared/mail/capture-mail-sender.ts`: `captured_mail`에 기록
  - `apps/api/src/shared/mail/mail.module.ts`: `MAIL_DRIVER`로 선택
  - `apps/api/src/shared/mail/templates/verification-code.ts`: 한국어 제목·본문, 10분 유효 안내
- [X] T052 [P] [US1] 개발 메일함 스크립트를 만든다: `apps/api/scripts/mail-last.ts`(`pnpm --filter api mail:last <이메일>`, production 차단)
- [X] T053 [US1] 코드 저장소를 만든다: `apps/api/src/modules/auth/infrastructure/prisma-verification-code.repository.ts`(이메일·접속 주소별 최근 발송 조회, 같은 챌린지의 이전 코드 무효화, 시도 증가는 원자적 UPDATE, 이메일의 유효한 행 조회)
- [X] T054 [US1] 가입 명령을 만든다.
  - `apps/api/src/modules/auth/application/signup.handlers.ts`(요청·확인 핸들러와 이메일 정책을 한 파일에 둔다)
    - 도메인 → 중복 → 제한 → 챌린지 생성 → 발급·발송
    - `VerificationCode.signupPayload`에 `User.name`·`User.department`·`User.jobTitle`·`User.signupDivisionId` 저장
  - `apps/api/src/modules/auth/application/verify-signup.handler.ts`
    - User + `AuthIdentity`(email_code) 생성
    - 부트스트랩 관리자 부여, 세션 발급
    - `UserSignedUp` 이벤트 발행
- [X] T055 [US1] 로그인 명령을 만든다: `apps/api/src/modules/auth/application/login.handlers.ts`(미가입 404, 비활성 403, `AuthIdentity.lastUsedAt` 갱신)
- [X] T056 [US1] 로그아웃 명령을 만든다: `apps/api/src/modules/auth/application/login.handlers.ts`의 `LogoutHandler`(세션 폐기, 감사 기록)
- [X] T057 [US1] 인증 DTO를 만든다: `apps/api/src/modules/auth/presentation/dto/*.dto.ts`
  - contracts/openapi.yaml의 `SignupRequest`·`VerifyRequest`
  - data-model.md 길이 제한: `User.name`, `User.department`, `User.jobTitle`
- [X] T058 [US1] 인증 컨트롤러를 만든다: `apps/api/src/modules/auth/presentation/auth.controller.ts`
  - `/auth/signup/code`, `/auth/signup/verify`, `/auth/login/code`, `/auth/login/verify`, `/auth/logout`
  - 코드 요청 응답에 `tig_challenge` 쿠키(`HttpOnly`, `Path=/api/v1/auth`, 30분)를 주고 확인 성공 시 지운다
  - `@Public()`, `@ApiProblemResponses`
- [X] T059 [US1] 현재 사용자 API를 만든다: `apps/api/src/modules/users/presentation/me.controller.ts`(`GET /me`, `Me.permissions` 요약). `apps/api/src/modules/users/application/get-me.query.ts`
- [X] T060 [P] [US1] 부문 목록 API를 만든다: `apps/api/src/modules/users/presentation/divisions.controller.ts`(`GET /divisions`, `@Public()`)
- [X] T061 [US1] 명세와 클라이언트를 갱신한다: `apps/api/src/openapi.json` 재생성 → `packages/api-client/src/schema.d.ts` 재생성
- [X] T062 [P] [US1] 웹 라우팅 보호를 만든다: `apps/web/src/proxy.ts`(`tig_session` 없으면 `(shell)` 경로를 `/login?next=`로. `/api/*` 요청에는 `x-client-ip`와 `x-internal-proxy-secret` 헤더를 붙여 넘긴다)
- [X] T063 [P] [US1] 가입 화면을 만든다.
  - `apps/web/src/app/(auth)/signup/page.tsx`
  - `apps/web/src/features/auth/signup-form.tsx`: RHF + zod
    - 이름·이메일·부문 선택·부서·직무 → 코드 입력 단계
    - 1분 재발송 타이머, 스팸함·관리자 문의 안내("이 화면을 닫지 말고 관리자에게 비상 코드를 요청하세요")
- [X] T064 [P] [US1] 로그인 화면을 만든다.
  - `apps/web/src/app/(auth)/login/page.tsx`
  - `apps/web/src/features/auth/login-form.tsx`: 이메일 → 6자리 코드 입력(숫자 키패드, 붙여넣기 지원), 오류 type별 안내
- [X] T065 [US1] 세션 만료 처리를 만든다: `apps/web/src/features/auth/use-session-expiry.ts`
  - 401 수신 시 작성 중 폼 값을 sessionStorage에 임시 보관하고 경고 후 로그인 이동
  - 로그인 후 복원(US1-6)

**Checkpoint**: 가입·로그인·로그아웃이 동작하고 역할 미지정 사용자로 들어갈 수 있다

---

## Phase 4: User Story 2 - 관리자가 사용자에게 역할과 사업부문을 부여한다 (Priority: P1)

**Goal**: 사용자 목록·상세, 역할 부여·회수, 비활성화, 마지막 관리자 보호, 역할 요청 알림, 부문 이동 처리

**Independent Test**: quickstart.md 시나리오 2, 5, 6, 8, 15

### Tests for User Story 2

- [X] T066 [P] [US2] 역할 부여 단위 테스트를 쓴다: `apps/api/src/modules/users/domain/role-assignment.spec.ts`
  - architect는 `RoleAssignment.architectArea` 필수
  - admin·auditor는 `RoleAssignment.divisionId` 없음, 나머지는 필수
  - 중복 거부, 마지막 관리자 회수 거부
- [X] T067 [P] [US2] 사용자 관리 통합 테스트를 쓴다: `apps/api/test/integration/users.int.spec.ts`
  - 비관리자 403
  - 부여 후 다음 요청부터 접근 가능(SC-003), 회수 시 `RoleAssignment.revokedAt` 기록
  - 마지막 관리자 회수·비활성화 409
  - 비활성화 시 기존 세션 401
  - 감사 전/후 기록
  - 가입 시 admin 전원에게 WorkItem·Notification(FR-010)
  - 비상 코드: 비관리자 403, 유효한 요청 없으면 409, 발급 코드로 같은 챌린지에서 로그인·가입 성공, 다른 챌린지에서는 400, 감사 기록에 코드 미포함(FR-002e)
- [X] T068 [P] [US2] (산출물 API가 생기는 US3 T097 이후 실행) 부문 이동 통합 테스트를 쓴다: `apps/api/test/integration/division-transfer.int.spec.ts`(금융 → 물류 이동 후 본인 작성 금융 산출물 조회 가능·수정 403, 타인 금융 산출물 404, 작성자 표시 유지)
- [X] T069 [P] [US2] 사용자 관리 E2E를 쓴다: `apps/web/e2e/users.spec.ts`(역할 미지정 필터 → 부여 → 해당 사용자 화면 변화, axe)

### Implementation for User Story 2

- [X] T070 [P] [US2] 역할 부여 도메인을 만든다: `apps/api/src/modules/users/domain/role-assignment.ts`(data-model.md `RoleAssignment.role`·`RoleAssignment.architectArea`·`RoleAssignment.divisionId` 조합 규칙)와 `apps/api/src/modules/users/domain/last-admin.ts`
- [X] T071 [US2] 사용자 저장소를 만든다: `apps/api/src/modules/users/infrastructure/prisma-user.repository.ts`(목록 커서 페이지, `q`·`unassigned`·`status` 필터, 활성 admin 수 `FOR UPDATE` 확인)
- [X] T072 [US2] 역할 명령을 만든다: `apps/api/src/modules/users/application/grant-role.handler.ts`, `apps/api/src/modules/users/application/revoke-role.handler.ts`(행 유지, `RoleAssignment.revokedBy`·`RoleAssignment.revokedAt` 기록, 감사·이벤트)
- [X] T073 [US2] 사용자 상태 명령을 만든다: `apps/api/src/modules/users/application/set-user-status.handler.ts`(`User.status` inactive 시 세션 전체 폐기, 마지막 관리자 보호)
- [X] T074 [US2] 비상 코드 발급 명령을 만든다: `apps/api/src/modules/auth/application/issue-emergency-code.handler.ts`
  - 그 이메일의 유효한 VerificationCode 행에 새 `VerificationCode.codeHmac`을 설정하고 `VerificationCode.attempts`·`VerificationCode.expiresAt`·`VerificationCode.issuedBy`를 data-model.md 비상 코드 규칙대로 바꾼다
  - 유효한 행이 없으면 `no-active-challenge` 오류, 감사 기록(`auth.code.issued_by_admin`, 코드 값 제외)
- [X] T075 [P] [US2] 운영자용 비상 코드 스크립트를 만든다: `apps/api/scripts/issue-code.ts`(`pnpm --filter api auth:issue-code <이메일>`, T074 핸들러 호출, 행위자는 `system`으로 감사 기록)
- [X] T076 [US2] 역할 요청 알림을 만든다: `apps/api/src/modules/users/application/on-user-signed-up.ts`(`UserSignedUp` → 활성 admin에게 `role_request` WorkItem·Notification, 역할 부여 시 그 WorkItem 완료)
- [X] T077 [US2] 사용자 조회를 만든다: `apps/api/src/modules/users/application/list-users.query.ts`, `apps/api/src/modules/users/application/get-user.query.ts`
- [X] T078 [US2] 사용자 관리 API를 만든다: `apps/api/src/modules/users/presentation/users.controller.ts`
  - `/users`, `/users/{userId}`, `/users/{userId}/roles`, `/users/{userId}/roles/{assignmentId}`, `/admin/emergency-codes`
  - `users.manage` 권한 검사
  - DTO는 contracts/openapi.yaml `RoleGrant`
- [X] T079 [US2] 명세와 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T080 [P] [US2] 사용자 목록 화면을 만든다: `apps/web/src/app/(shell)/admin/users/page.tsx`, `apps/web/src/features/users/user-table.tsx`(검색, 역할 미지정 필터, 상태 배지)
- [X] T081 [P] [US2] 사용자 상세·역할 편집 화면을 만든다: `apps/web/src/app/(shell)/admin/users/[userId]/page.tsx`, `apps/web/src/features/users/role-editor.tsx`(역할·영역·부문 선택, 회수 확인, 마지막 관리자 오류 안내, 비활성화)
- [X] T082 [P] [US2] 비상 코드 발급 화면을 만든다: `apps/web/src/features/users/emergency-code-dialog.tsx`(이메일 입력 → 코드와 만료 시각을 한 번만 표시, 본인 확인 후 전달하라는 안내, 요청 없음 409 안내)

**Checkpoint**: 관리자가 권한을 관리하고, 권한 변화가 다음 요청부터 적용된다

---

## Phase 5: User Story 3 - 산출물이 ID·버전·상태 규칙을 공통으로 따른다 (Priority: P1)

**Goal**: 산출물 커널(contracts/kernel.md ArtifactKernel)과 조회·메타데이터·링크·폐기 API

**Independent Test**: quickstart.md 시나리오 9~11과 `artifacts.int.spec.ts`

### Tests for User Story 3

- [X] T083 [P] [US3] ID 형식 단위 테스트를 쓴다: `apps/api/src/modules/artifacts/domain/artifact-code.spec.ts`(`Artifact.code` 형식, 영역 필요 유형, 4자리 0 채움, 9999 초과, 인용 `CODE@vN` 파싱)
- [X] T084 [P] [US3] 버전 Aggregate 단위 테스트를 쓴다: `apps/api/src/modules/artifacts/domain/artifact.spec.ts`
  - 승인 본문 변경 → 새 초안
  - 열린 초안 1개
  - 승인 시 이전 승인 `superseded`·`ArtifactVersion.supersedesVersionId`
  - 폐기, 잠금 `ArtifactVersion.version` 불일치
  - 커널 → 정책 → 영역 규칙 순서
  - `ArtifactVersion.approvedAt`이 있으면 상태와 관계없이 본문 변경 거부
  - `ArtifactVersion.needsReviewSince` 기록·해제가 상태를 바꾸지 않음
- [X] T085 [P] [US3] 참조 규칙 단위 테스트를 쓴다: `apps/api/src/modules/artifacts/domain/reference.spec.ts`(대체·폐기 대상 신규 참조 거부, 그런 참조가 있으면 승인 거부, 상위 승인 시 `ArtifactReference.needsReview`)
- [X] T086 [P] [US3] 커널 통합 테스트를 쓴다: `apps/api/test/integration/artifacts.int.spec.ts`
  - 동시 생성 50건 ID 중복 없음(R7)
  - DB 트리거가 승인 버전 본문 UPDATE 거부
  - 상위 v2 승인 → 하위 승인 버전에 `needsReviewSince` 기록, 상태는 `approved` 유지, 담당자 WorkItem·Notification
  - 목록: 유형·부문·상태·`needsReview` 필터, 권한 밖 0건, 승인 전 버전은 작성자·담당자·아키텍트·참여자에게만(FR-015a)
  - 메타데이터 `If-Match` 불일치 409 (메타데이터 API는 US6 T126에서 만들고 T122에서 검증한다)
  - 링크 양방향, 권한 없는 링크는 title null
  - 폐기, 감사 기록

### Implementation for User Story 3

- [X] T087 [P] [US3] ID 값 객체를 만든다: `apps/api/src/modules/artifacts/domain/artifact-code.ts`(`Artifact.code` 생성·파싱, `Citation`)
- [X] T088 [P] [US3] 상태 정의를 만든다: `apps/api/src/modules/artifacts/domain/version-status.ts`(`ArtifactVersion.status` 7종)와 `apps/api/src/modules/artifacts/domain/transition-rule.ts`(영역 규칙 등록 타입)
- [X] T089 [US3] 산출물 Aggregate를 만든다: `apps/api/src/modules/artifacts/domain/artifact.ts`(create, editDraft, revise, transition, clearNeedsReview, setParticipants, deprecate. 도메인 이벤트 `ArtifactVersionApproved`·`ArtifactDeprecated`를 수집한다)
- [X] T090 [P] [US3] 참조 규칙을 만든다: `apps/api/src/modules/artifacts/domain/reference.ts`(`ArtifactReference.relation`, 대상 상태 검사, 승인 가능 여부)
- [X] T091 [US3] ID 발급기를 만든다: `apps/api/src/modules/artifacts/infrastructure/prisma-id-counter.ts`(`IdCounter.next` 증가 `UPDATE … RETURNING`, 없으면 `INSERT … ON CONFLICT`)
- [X] T092 [US3] 산출물 저장소를 만든다: `apps/api/src/modules/artifacts/infrastructure/prisma-artifact.repository.ts`(Aggregate 저장 시 `ArtifactVersion.version` 조건부 UPDATE → 0행이면 충돌, `Artifact.searchTitle`·`Artifact.approvedTitle` 동기화)
- [X] T093 [US3] 재검토 전파를 만든다: `apps/api/src/modules/artifacts/application/on-version-approved.ts`(하위 참조 `ArtifactReference.needsReview`·`ArtifactReference.flaggedAt`, 하위 승인 버전 `ArtifactVersion.needsReviewSince` 기록(상태 유지), 담당자 WorkItem·Notification, 감사)
- [X] T094 [US3] 커널 서비스를 만든다: `apps/api/src/modules/artifacts/application/artifact-kernel.service.ts`(contracts/kernel.md 명령 전부, 정책 검사, 감사. FR-023의 경고 화면은 영역 spec 몫이고 커널은 승인만 막는다)와 `apps/api/src/modules/artifacts/index.ts`
- [X] T095 [US3] 산출물 조회를 만든다: `apps/api/src/modules/artifacts/application/get-artifact.query.ts`(정책 → 없거나 권한 없으면 404, `readOnly` 계산, ETag), `get-version.query.ts`, `get-links.query.ts`(권한 없는 상대 title 가림), `list-artifacts.query.ts`(`visibleScope` 조건, 유형·부문·상태·`needsReview` 필터, 커서 페이지). 작성자·담당자는 `UserRef.active`를 함께 돌려준다
- [X] T096 [US3] 산출물 API를 만든다: `apps/api/src/modules/artifacts/presentation/artifacts.controller.ts`
  - `/artifacts`, `/artifacts/{code}`, `/artifacts/{code}/versions/{versionNo}`, `/artifacts/{code}/links`, `/artifacts/{code}/deprecate`
  - code 경로 패턴 검증
- [X] T097 [US3] 시험 산출물 seed를 만든다: `apps/api/prisma/seed.dev.ts`(개발 전용. 승인된 `PRN-AA-0001@v1`(COMMON), 이를 참조하는 `ADR-0001`(FIN) 초안. quickstart.md 시나리오 9)
- [X] T098 [US3] 명세와 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T099 [P] [US3] 인용 복사 컴포넌트를 만든다: `apps/web/src/shared/ui/citation.tsx`(`CODE@vN` 표시·복사, 상태 배지)와 `apps/web/src/shared/ui/user-ref.tsx`(비활성 사용자는 "비활성 사용자"로 표시)

**Checkpoint**: 영역 spec이 커널 위에서 바로 산출물을 만들 수 있다

---

## Phase 6: User Story 4 - 감사 이력을 조회한다 (Priority: P2)

**Goal**: 관리자·감사자의 감사 이력 필터 조회

**Independent Test**: quickstart.md 시나리오 14

### Tests for User Story 4

- [X] T100 [P] [US4] 감사 조회 통합 테스트를 쓴다: `apps/api/test/integration/audit-query.int.spec.ts`(기간·행위자·대상·`actionPrefix` 필터, 커서 페이지, 일반 사용자 403, 수정·삭제 경로 없음 확인: openapi.json에 `/audit` PATCH·DELETE 없음)
- [X] T101 [P] [US4] 감사 화면 E2E를 쓴다: `apps/web/e2e/audit.spec.ts`(최근 7일·권한 변경 필터, axe)

### Implementation for User Story 4

- [X] T102 [US4] 감사 조회를 만든다: `apps/api/src/modules/audit/application/list-audit.query.ts`(`AuditEntry.occurredAt` desc 커서, 인덱스 사용)
- [X] T103 [US4] 감사 API를 만든다: `apps/api/src/modules/audit/presentation/audit.controller.ts`(`GET /audit`, `audit.read` 권한)
- [X] T104 [US4] 명세와 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T105 [P] [US4] 감사 화면을 만든다: `apps/web/src/app/(shell)/admin/audit/page.tsx`, `apps/web/src/features/audit/audit-filters.tsx`(기간 프리셋·행위 유형·사용자), `apps/web/src/features/audit/audit-table.tsx`(KST 시각, 전/후 diff 펼침)

**Checkpoint**: 감사 기록을 걸러 볼 수 있다

---

## Phase 7: User Story 5 - 공통 앱 셸로 이동하고 찾는다 (Priority: P2)

**Goal**: 사이드바, 상단 바, ⌘K 검색, 할 일·알림, 테마

**Independent Test**: quickstart.md 시나리오 12, 13

### Tests for User Story 5

- [X] T106 [P] [US5] 검색 통합 테스트를 쓴다: `apps/api/test/integration/search.int.spec.ts`(ID·제목 부분 일치, 한글 2글자 검색어, 권한 밖 결과 0건, 역할 미지정은 COMMON 승인만, 승인본만 보는 사용자는 초안 제목으로 찾을 수 없음, 20건 제한, 1만 건 seed에서 p95 1초 이내)
- [X] T107 [P] [US5] inbox·설정 통합 테스트를 쓴다: `apps/api/test/integration/inbox.int.spec.ts`(본인 항목만, 읽음 처리, `unreadCount`, 테마 저장)
- [X] T108 [P] [US5] 앱 셸 E2E를 쓴다: `apps/web/e2e/shell.spec.ts`(⌘K 키보드만으로 검색·이동, 알림 열기·이동, 다크 테마 유지와 첫 화면 깜빡임 없음, 사이드바 접기, 권한 없는 메뉴 숨김, axe)

### Implementation for User Story 5

- [X] T109 [P] [US5] 검색 쿼리를 만든다: `apps/api/src/modules/search/application/search.query.ts`(`Artifact.code` 접두 일치 + 제목 trigram. 승인본만 보는 주체는 `Artifact.approvedTitle`, 그 밖에는 `Artifact.searchTitle`. `visibleScope` 조건)와 `apps/api/src/modules/search/presentation/search.controller.ts`
- [X] T110 [P] [US5] inbox 조회 API를 만든다: `apps/api/src/modules/inbox/application/list-inbox.query.ts`, `apps/api/src/modules/inbox/presentation/inbox.controller.ts`(`/inbox/work-items`, `/inbox/notifications`, `/inbox/notifications/read`)
- [X] T111 [P] [US5] 테마 설정 API를 만든다: `apps/api/src/modules/users/presentation/me.controller.ts`에 `PATCH /me/preferences`(`User.theme`)
- [X] T112 [US5] 명세와 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T113 [US5] 셸 레이아웃을 만든다: `apps/web/src/app/(shell)/layout.tsx`
  - 서버에서 `/me` 조회
  - `tig_theme` 쿠키로 `<html data-theme>` 설정
  - `apps/web/src/app/layout.tsx`에 Pretendard 폰트를 넣는다
- [X] T114 [P] [US5] 사이드바를 만든다: `apps/web/src/app/(shell)/sidebar.tsx`(아이콘 레일 + 펼침, 영역 메뉴, `Me.permissions`로 관리 메뉴 표시, 접힘 상태는 첫 화면 깜빡임이 없도록 쿠키, 접힘 툴팁)
- [X] T115 [P] [US5] 상단 바를 만든다(새로 만들기 메뉴는 산출물 작성 화면이 생기는 영역 spec에서 단다): `apps/web/src/features/shell/topbar.tsx`(새로 만들기 메뉴 자리, 검색 버튼, 알림, 사용자 메뉴: 이름·역할·부문, 테마, 로그아웃)
- [X] T116 [P] [US5] 명령 팔레트를 만든다: `apps/web/src/features/shell/command-palette.tsx`(⌘K·Ctrl+K, 디바운스 150ms `/search`, 화면 이름 정적 목록을 권한으로 거름, 방향키·Enter 이동)
- [X] T117 [P] [US5] 알림 패널을 만든다: `apps/web/src/features/inbox/notification-popover.tsx`(읽지 않은 수 배지, 30초 간격 갱신은 `x-passive: 1` 헤더로 보냄, 선택 시 이동·읽음)
- [X] T118 [P] [US5] 내 할 일 대시보드를 만든다: `apps/web/src/app/(shell)/page.tsx`, `apps/web/src/features/inbox/work-item-list.tsx`(이유·원천 인용·기한 KST, 빈 상태 안내)
- [X] T119 [P] [US5] 테마 전환을 만든다: `apps/web/src/features/shell/theme-switcher.tsx`(라이트·다크·시스템, 쿠키 + `PATCH /me/preferences`)
- [X] T120 [P] [US5] 부문 필터를 만든다: `apps/web/src/features/shell/division-filter.tsx`(겸직자의 현재 부문 걸러 보기, URL 검색 파라미터 → `/artifacts`·`/inbox` 조회의 `divisionCode`)

**Checkpoint**: 모든 화면이 공통 셸 안에서 동작한다

---

## Phase 8: User Story 6 - 공통 분류체계로 산출물을 분류한다 (Priority: P3)

**Goal**: 분류 관리, 산출물 분류·태그, 태그 제안

**Independent Test**: spec US6 시나리오 1~3

### Tests for User Story 6

- [X] T121 [P] [US6] 분류 규칙 단위 테스트를 쓴다: `apps/api/src/modules/taxonomy/domain/taxonomy-term.spec.ts`(`TaxonomyTerm.code` 형식·불변, 사용 중지 후 신규 선택 불가·기존 유지)와 `apps/api/src/modules/taxonomy/domain/tag-name.spec.ts`(`Tag.name` 정규화)
- [X] T122 [P] [US6] 분류 통합 테스트를 쓴다: `apps/api/test/integration/taxonomy.int.spec.ts`(관리자만 추가·변경 403, 비활성 term 지정 거부, 메타데이터 변경 시 버전 유지·감사 전/후, 서로 다른 유형 산출물을 같은 분류로 함께 조회, 태그 제안 상위 10)

### Implementation for User Story 6

- [X] T123 [US6] 분류 스키마를 만든다: `apps/api/prisma/schema/taxonomy.prisma`
  - data-model.md 기준 필드: `TaxonomyTerm.scheme`, `TaxonomyTerm.code`, `TaxonomyTerm.label`, `TaxonomyTerm.active`, `TaxonomyTerm.sortOrder`, `Tag.name`(고유), `ArtifactTerm`, `ArtifactTag`
  - 마이그레이션 `apps/api/prisma/migrations/0008_taxonomy/migration.sql`(`Tag.name` trigram 인덱스, 분류 값 삭제 금지 트리거)
  - `apps/api/prisma/seed.ts`에 AA·TA·DA와 기본 기술 카테고리 추가
- [X] T124 [P] [US6] 분류 도메인을 만든다: `apps/api/src/modules/taxonomy/domain/taxonomy-term.ts`, `apps/api/src/modules/taxonomy/domain/tag-name.ts`
- [X] T125 [US6] 분류 서비스를 만든다: `apps/api/src/modules/taxonomy/application/taxonomy.service.ts`(term 추가·변경, 태그 제안, 산출물 메타데이터용 `resolveTerms`·`upsertTags`)와 `apps/api/src/modules/taxonomy/index.ts`
- [X] T126 [US6] 메타데이터 변경을 만든다: `apps/api/src/modules/artifacts/application/update-metadata.handler.ts`(`If-Match`를 `Artifact.version`과 비교, taxonomy 공개 서비스 사용, 산출물 버전 유지, 감사 전/후)와 `artifacts.controller.ts`의 `PATCH /artifacts/{code}/metadata`. `list-artifacts.query.ts`에 `termId`·`tag` 필터를 더한다(FR-027)
- [X] T127 [US6] 분류 API를 만든다: `apps/api/src/modules/taxonomy/presentation/taxonomy.controller.ts`(`/taxonomy/terms`, `/taxonomy/terms/{termId}`, `/tags/suggest`)
- [X] T128 [US6] 명세와 클라이언트를 갱신한다: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T129 [P] [US6] 분류 관리 화면을 만든다: `apps/web/src/app/(shell)/admin/taxonomy/page.tsx`, `apps/web/src/features/taxonomy/term-table.tsx`(추가·이름 변경·사용 중지)
- [X] T130 [P] [US6] 태그 입력 컴포넌트를 만든다: `apps/web/src/shared/ui/tag-input.tsx`(입력 중 `/tags/suggest` 제안을 먼저 보여 주고 새 태그는 확인 후 추가)

**Checkpoint**: 모든 스토리가 독립적으로 동작한다

---

## Phase 9: Polish & Cross-Cutting Concerns

- [ ] T131 [P] 모션 컴포넌트를 이식한다(R15): `apps/web/src/shared/ui/motion/`(사이드바 접기, 명령 팔레트, 탭, 세그먼트를 React로 새로 구현). designbookmark 라이선스 확인 전에는 원본 코드를 복사하지 않는다
  - 진행: 스프링 엔진(`spring.ts`), Springy input, Spring dropdown, 출도착 보드 타일(`flap.tsx`), 단어 블러(`word-reveal.tsx`), 와이프·행 펼침 등장을 구현했다. 명령 팔레트(MorphPanel)·사이드바 접기·분류 스위치·길게 눌러 삭제도 구현했다. 남은 것: 탭(산출물 상세가 생기는 영역 spec에서)
- [X] T132 [P] 문구를 점검한다: `apps/web/src/messages/ko.json`에서 하드코딩 문자열이 없는지 린트 규칙(`i18next/no-literal-string` 또는 동등)으로 확인
- [X] T133 [P] 접근성을 점검한다: 모든 E2E에 axe 위반 0건, 키보드만으로 시나리오 1~15 수행(`apps/web/e2e/a11y.spec.ts`)
- [X] T134 [P] 보안을 점검한다: `apps/api/test/integration/security.int.spec.ts`
  - `Origin` 불일치 403, 정의되지 않은 필드 400
  - Problem에 스택 없음
  - 로그에 이메일·코드·토큰 없음(로거 출력 캡처)
- [ ] T135 [P] Vercel Preview를 확인한다: Pro 요금제, api 함수 리전 `sin1`, Neon 싱가포르 리전·브랜치 연결, Preview·Production 환경 변수 분리, Production에 `MAIL_DRIVER=capture` 없음
- [ ] T136 메일 도착률을 확인한다: `SMS_DRIVER=twilio`·`MAIL_DRIVER=twilio`(ADR-0013)로 국내 휴대폰과 회사 메일함에 10회씩 발송해 도착 시간과 스팸 분류를 기록한다(SC-001). 결과는 `specs/001-common-foundation/quickstart.md` 배포 전 확인 아래에 적는다
- [X] T137 [P] 원격 저장소에 올리기 전에 `docs/design/motion/vendor/`의 designbookmark 원본 53개의 라이선스를 확인하고, 확인되지 않으면 저장소에서 뺀 뒤 `docs/adr/`에 새 ADR로 기록한다
- [ ] T138 [P] 외부 서비스(Vercel, Neon, Twilio) 사용에 대한 사내 보안 승인과 Twilio 정식 계정 전환을 확인하고 결과를 `specs/001-common-foundation/quickstart.md` 배포 전 확인에 적는다
- [ ] T139 quickstart.md 수동 시나리오 1~15를 수행하고 결과를 기록한다

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → 스토리 phase(3~8) → Polish(9)
- 스토리는 Foundational 뒤에 시작한다. 통합 테스트는 `test/support/session.ts`로 로그인을 우회하므로 API 작업은 US1 없이도 진행할 수 있다.

### User Story Dependencies

| 스토리 | 의존 | 비고 |
| --- | --- | --- |
| US1 | Foundational | MVP |
| US2 | Foundational | 화면 확인에는 US1 로그인이 필요. 비상 코드(T074)는 US1의 T049·T053을 쓴다 |
| US3 | Foundational | US1·US2와 독립 |
| US4 | Foundational | 조회할 기록은 US1~US3에서 생긴다 |
| US5 | US1(로그인 화면), US3(목록 조회) | |
| US6 | US3(산출물 메타데이터·목록 조회) | |

산출물 테이블(T023)과 이벤트 디스패처(T035)는 Foundational에 있어 US1·US2의 테스트가 US3을 기다리지 않는다.

### Within Each User Story

- 테스트 작성·실패 확인 → 스키마·도메인 → 저장소 → 명령·조회 → 컨트롤러 → 명세·클라이언트 갱신 → 화면
- 같은 파일을 고치는 작업(`me.controller.ts`, `artifacts.controller.ts`, `seed.ts`, `openapi.json`)은 순서대로 한다

### Parallel Opportunities

- Setup: T002부터 T010까지
- Foundational: `[P]` 표시 작업. 스키마 파일(T018, T019, T020, T023)은 파일이 달라 함께 작성할 수 있고, 마이그레이션은 순서대로 만든다
- 스토리 내부: 모든 `[P]` 테스트, 서로 다른 도메인 파일, 화면 컴포넌트
- Foundational 이후 US1·US3을 동시에 진행할 수 있다

---

## Parallel Example: User Story 1

```bash
# 테스트 먼저
Task: "T042 인증 코드 단위 테스트 apps/api/src/modules/auth/domain/verification-code.spec.ts"
Task: "T043 이메일 도메인 단위 테스트 apps/api/src/modules/auth/domain/email-domain.spec.ts"
Task: "T044 인증 API 통합 테스트 apps/api/test/integration/auth.int.spec.ts"
Task: "T046 가입·로그인 E2E apps/web/e2e/auth.spec.ts"

# 서로 다른 파일의 구현
Task: "T048 apps/api/src/modules/auth/domain/email-domain.ts"
Task: "T049 apps/api/src/modules/auth/domain/verification-code.ts"
Task: "T050 apps/api/src/modules/auth/infrastructure/hmac-code-hasher.ts"
Task: "T051 apps/api/src/shared/mail/*"
```

## Parallel Example: User Story 3

```bash
Task: "T083 artifact-code.spec.ts"
Task: "T084 artifact.spec.ts"
Task: "T085 reference.spec.ts"
Task: "T087 artifact-code.ts"
Task: "T088 version-status.ts, transition-rule.ts"
Task: "T090 reference.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 Setup
2. Phase 2 Foundational
3. Phase 3 US1
4. 확인: 가입·로그인·로그아웃, 외부 도메인 거부, 코드 규칙
5. Vercel Preview 배포로 메일 도착 확인(T136 선행 가능)

### Incremental Delivery

각 스토리가 끝나면 `main` 위로 rebase해 fast-forward로 병합한다.

1. US1 → 로그인 가능
2. US2 → 관리자가 권한 부여. 실사용자 초대 가능
3. US3 → 산출물 커널 완료. 영역 spec(원칙부터) 착수 가능
4. US5 → 앱 셸 완성
5. US4 → 감사 조회
6. US6 → 분류 관리

US4·US5는 같은 P2다. 사용자에게 보이는 셸이 먼저 필요해 US5를 앞에 둔다.

---

## Notes

- 커밋은 `feat`·`fix`·`chore`·`docs` 한 줄, AI 작성 표기 없음. 스토리 단위로 묶어도 된다
- 주석은 "왜"에만 쓴다(헌장 V). 테스트 이름이 규칙을 설명하도록 한다
- 각 Checkpoint에서 해당 스토리만으로 동작을 확인한다
