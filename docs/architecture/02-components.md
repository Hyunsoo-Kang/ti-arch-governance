# 02. 컴포넌트 (C4 L3)

[← 목차](README.md)

## 1. API 구조 개요

`apps/api`는 **Modular Monolith**다. 헌장 기준 "거버넌스 영역 1개 = NestJS 모듈 1개 = Bounded Context 1개"이며, 모듈 안은 Clean/Hexagonal
4계층이다(ADR-0004). 모듈은 `apps/api/src/app.module.ts`에서 아래 순서로 등록되고, 모든 요청에 `TraceMiddleware` → `OriginMiddleware`가 적용된다.

```
apps/api/src/
├─ main.ts / app.factory.ts   # 전역 접두어 api/v1, cookie-parser, ValidationPipe, ProblemFilter, /api/docs(Scalar)
├─ app.module.ts
├─ openapi.json               # 커밋된 명세(런타임 생성 안 함, ADR-0014)
├─ generated/                 # Prisma 클라이언트(생성물)
├─ modules/<모듈>/
│  ├─ domain/          # 순수 TS: 상태 머신, 불변 규칙, 본문 스키마(zod), 점수 계산
│  ├─ application/     # 유스케이스(핸들러·쿼리·서비스), 포트(리포지토리·모델·스토리지 인터페이스)
│  ├─ infrastructure/  # Prisma 리포지토리, 외부 어댑터(AI SDK, Supabase Storage, TypeSafe)
│  ├─ presentation/    # 컨트롤러, DTO(class-validator + @nestjs/swagger)
│  ├─ <모듈>.module.ts
│  └─ index.ts         # 공개 API: 다른 모듈은 이것만 import
└─ shared/             # 모듈이 아닌 공용 기반(아래 §4)
```

## 2. 모듈 목록과 책임

| 모듈 | 분류 | 책임 | 주요 엔드포인트(접두어 `/api/v1`) |
| --- | --- | --- | --- |
| `auth` | 공통 | 가입·로그인 코드 발급/확인, 챌린지 쿠키, DB 세션, 전역 `SessionGuard`, 비상 코드 | `/auth/*`, `/admin/emergency-codes` |
| `users` | 공통 | 사용자·역할 부여/회수, 주체(`Subject`) 구성(`SubjectReader`), 내 정보·테마, 부문·조직, 아키텍트 명부 | `/me`, `/users`, `/divisions`, `/org` |
| `audit` | 공통 | 추가 전용 감사 기록(`AuditRecorder`), 감사 조회 | `/audit` |
| `inbox` | 공통 | 할 일(`work_item`)·알림(`notification`) | `/inbox/*` |
| `artifacts` | 공통(커널) | 산출물 ID·버전·상태 전이·참조·참여자·부문·폐기, 재검토 전파, 버전 댓글, 인용 형식 | `/artifacts/*`, 댓글 |
| `taxonomy` | 공통 | 분류 용어·태그, 공유 기술 목록(관계·병합), 시스템 목록, **프로젝트 기준 데이터**(`ProjectService`) | `/taxonomy/*`, `/tags/suggest`, `/technologies/*`, `/systems/*` |
| `reviews` | 공통 | 다중 검토 워크플로(`ReviewWorkflow`): 검토 요청·검토자·결정·철회, 검토자 요건, 단계 결재. 영역은 `ReviewProfile`로 등록. 컨트롤러 없음(영역 모듈이 경로를 소유) | — |
| `search` | 공통 | 전역 검색(⌘K): 제목·본문 텍스트·시스템 이름, 권한 조건 SQL | `/search` |
| `principles` | 영역 | 원칙(TOGAF 형식, `principle@1`/`@2`), 카탈로그 순서, 반출 | `/principles/*` |
| `baselines` | 영역 | 기술 기준선·항목, 부문 → 전사 공통 확장(`extends`), 기술 기준표(radar), 기준선 대조 공개 서비스(`BaselineConformance`), 퇴출 기한 cron | `/baselines/*` |
| `decisions` | 영역 | ADR, 수행팀 제안·넘겨받기, 대체(supersede), 기준선 예외, 결정 그래프·타임라인 | `/adrs/*`, `/technologies/{id}/decisions` |
| `gate-reviews` | 영역 | 리뷰 게이트·체크리스트·결재선 틀, 회차, 리뷰(`REV`), 지적사항, 지적 기한 cron | `/review-gates/*`, `/reviews/*`, `/review-cycles/*` |
| `compliance` | 영역 | 평가표·결재선 틀, 회차, 평가(`CMP`) 자가 점검·판정·단계 결재, 시정 조치, 현황판, 기한 cron | `/compliance/*`, `/systems/{id}/compliance` |
| `advisor` | AI | AI 권고·초안 점검·채팅·A2UI 배치·보정 판정·첨부·AI 설정/지표 | `/advisor/*`, `/chat/*`, `/admin/ai/*` |
| `projects` | 허브 | 012 프로젝트 허브: 목록(건강·게이트 진행), 상세 overview, 멤버 후보 | `/projects/*` |

엔드포인트는 `openapi.json` 기준 222개다(cron 3개와 개발 전용 업로드 경로는 `@ApiExcludeController`로 명세에서 제외).

## 3. 모듈 의존 관계 (실제 import 기준)

각 모듈 폴더에서 `../<다른 모듈>/index.js` import를 모아 만든 그래프다(테스트 파일 제외, 커밋 `9f038cf`).

| 모듈 | 의존하는 모듈 |
| --- | --- |
| `audit`, `inbox` | (없음) |
| `taxonomy` | audit |
| `users` | audit, inbox |
| `auth` | audit, users |
| `artifacts` | audit, inbox, taxonomy, users |
| `search` | artifacts |
| `reviews` | artifacts, audit, inbox, users |
| `principles` | artifacts, audit, inbox, reviews, taxonomy, users |
| `baselines` | artifacts, audit, inbox, reviews, taxonomy, users |
| `decisions` | artifacts, audit, **baselines**, inbox, reviews, taxonomy, users |
| `gate-reviews` | artifacts, audit, **baselines**, inbox, reviews, taxonomy, users |
| `compliance` | artifacts, audit, **baselines**, **decisions**, **gate-reviews**, inbox, reviews, taxonomy, users |
| `advisor` | artifacts, audit, **baselines**, **compliance**, **decisions**, **gate-reviews**, inbox, taxonomy, users |
| `projects` | artifacts, **baselines**, taxonomy |

### 공통 모듈 계층

```mermaid
flowchart BT
  audit["audit"]
  inbox["inbox"]
  taxonomy["taxonomy"] --> audit
  users["users"] --> audit
  users --> inbox
  auth["auth"] --> users
  auth --> audit
  artifacts["artifacts<br/>(커널)"] --> audit
  artifacts --> inbox
  artifacts --> taxonomy
  artifacts --> users
  reviews["reviews<br/>(검토 워크플로)"] --> artifacts
  reviews --> audit
  reviews --> inbox
  reviews --> users
  search["search"] --> artifacts
```

### 영역 모듈 간 의존 (공통 모듈 화살표 생략)

영역 모듈은 모두 공통 모듈(artifacts·audit·inbox·taxonomy·users, 검토가 있으면 reviews)을 쓴다. 아래는 영역끼리의 의존만 그린 것이다.
의존은 거버넌스 흐름(원칙 → 기준선 → ADR·리뷰 → 컴플라이언스 → AI)과 같은 방향이며 순환이 없다.

```mermaid
flowchart LR
  principles["principles"]
  baselines["baselines<br/>BaselineConformance"]
  decisions["decisions<br/>AdrViews · AdrExceptions"]
  gate["gate-reviews<br/>ReviewEvidence · ReviewDigests"]
  compliance["compliance<br/>AssessmentDigests"]
  advisor["advisor"]
  projects["projects"]

  decisions --> baselines
  gate --> baselines
  compliance --> baselines
  compliance --> decisions
  compliance --> gate
  advisor --> baselines
  advisor --> decisions
  advisor --> gate
  advisor --> compliance
  projects --> baselines
```

- `principles`는 다른 영역에 공개 서비스를 내보내지 않는다(`index.ts`가 모듈만 export). 원칙을 인용하는 쪽은 커널의 참조·조회(`ArtifactReader`)로 읽는다.
- `advisor`는 영역 공개 서비스(요약 digest, 기준선 대조)를 **읽기 전용 도구**로 감싸 에이전트에 준다. `advisor`를 import하는 모듈은 없다.
- 참고: import 경계와 별개로, 조회 쿼리 일부는 공용 Prisma 클라이언트로 다른 모듈 테이블을 직접 읽는다(예: `projects/application/hub/*.query.ts`가
  `artifact`·`review_gate`·`adr_technology`·`ai_request`를 섹션별로, `advisor`가 `artifact`·`artifact_version`을). 린트는 코드 import만 검사하므로 이런 읽기는 리뷰로 관리한다.
  쓰기는 커널·영역 공개 서비스로만 한다 **[확인 필요: 모든 쓰기 경로를 전수 확인하지는 않음]**.

### 공개 API(`index.ts`) 주요 항목

| 모듈 | 내보내는 것 |
| --- | --- |
| artifacts | `ArtifactKernel`(create·editDraft·revise·transition·flag/clearNeedsReview·setParticipants·add/set/removeReference·deprecate·setDivisions·transferOwner), `ArtifactReader`, `CommentsService`, `TransitionRules`, `PlainTextExtractors`, 인용 함수(`formatCitation`·`parseItemCitation`…), 조회 쿼리 |
| reviews | `ReviewWorkflow`, `ReviewProfiles`/`ReviewProfile`, 리뷰 뷰·DTO, `checkReviewedTransition` |
| users | `SUBJECT_READER`, `ArchitectDirectory`, `UserAccounts`, `GetMeQuery` |
| taxonomy | `TaxonomyService`, `TechnologyService`, `SystemService`, `ProjectService`, 관련 DTO |
| baselines | `BaselineConformance` |
| decisions | `AdrExceptions`, `AdrDrafts`, `AdrViews`, `isProposer`, `parseAdrBody` |
| gate-reviews | `ReviewEvidence`, `ReviewDigests` |
| compliance | `AssessmentDigests`, `AssessmentViews`, `JUDGMENTS` |
| auth | `SessionService`, 세션 쿠키 함수 |
| audit / inbox | `AuditRecorder` / `InboxService` |

### 확장 지점 (등록 패턴)

커널과 공통 모듈은 영역을 모르고, 영역이 시작 시점(`onModuleInit`)에 규칙을 등록한다.

| 확장 지점 | 위치 | 영역이 등록하는 것 |
| --- | --- | --- |
| `TransitionRules` | artifacts | 유형별 상태 전이 추가 검사(예: 검토를 거친 전이만 승인) |
| `PlainTextExtractors` | artifacts | `body_schema`별 검색·요약용 텍스트 추출 |
| `CommentPolicies` | artifacts | 댓글 허용 조건 |
| `ReviewProfiles` | reviews | 범위 읽기, 요청 전 검사, 검토자 요건, 단계 결재, 승인·폐기 후처리, 할 일 종류 |
| `EventBus` (`DomainEventMap` 선언 병합) | shared/events | `artifact.version_approved`, `artifact.deprecated` 등 구독 |

## 4. 계층 규칙과 경계 검사

`apps/api/eslint.config.mjs`(eslint-plugin-boundaries + no-restricted-imports)가 CI 린트에서 강제한다.

| 규칙 | 내용 |
| --- | --- |
| 모듈 경계 | 다른 모듈의 `domain`·`application`·`infrastructure`·`presentation`을 직접 import 금지 → `index.ts`로만 |
| domain 순수성 | `domain`은 다른 계층·`generated`(Prisma)·`@nestjs/*`·`@prisma/*`·`pg`·`express`를 import 금지, 다른 모듈 `index.js`도 금지 |
| application | `presentation`에 의존 금지 |
| 런타임 메타데이터 비의존 | 생성자 주입은 모두 `@Inject(토큰)` 명시, 본문 검증은 `@ValidBody(Dto)`로 DTO 타입을 직접 전달(Vercel 빌드가 데코레이터 메타데이터를 만들지 않을 수 있음, ADR-0014) |

```mermaid
flowchart LR
  P["presentation<br/>컨트롤러·DTO"] --> A["application<br/>핸들러·쿼리·포트"]
  A --> D["domain<br/>순수 규칙"]
  I["infrastructure<br/>Prisma·외부 어댑터"] --> A
  I --> D
  P -.->|"금지"| X["다른 모듈 내부"]
```

### shared (모듈이 아닌 공용 기반)

| 폴더 | 내용 |
| --- | --- |
| `authz` | `Subject`·역할·부문 정의, 순수 함수 `authorize`/`authorizeAdmin`, 목록용 `ReadScope`, `@CurrentSubject`, `@Public`, 아키텍트 범위 |
| `config` | zod 환경 변수 스키마(`config.schema.ts`), 기동 시 검증 |
| `prisma` | `PrismaService`(adapter-pg), `Database`(AsyncLocalStorage 기반 트랜잭션 전파: 중첩 호출은 바깥 트랜잭션에 합류) |
| `events` | 프로세스 내 `EventBus`(동기 순차 실행, 같은 트랜잭션) |
| `errors`, `problem` | `DomainError`(코드 목록) → RFC 9457 `ProblemFilter` |
| `http` | Origin 검사, cron 인증, UUID 파라미터 파이프(`uuidOr404`), `@ValidBody`, OpenAPI 문서 빌더, `@ApiProblems`, `fetcher` |
| `request-context` | `traceId`·클라이언트 IP·행위자(AsyncLocalStorage) |
| `crypto` | `PiiCipher`(AES-256-GCM), 상수 시간 비교 `sameSecret` |
| `mail`, `sms` | 발송 포트 + 어댑터(smtp·twilio·resend·capture / twilio·bypass·capture) |
| `logging` | pino 구조화 로그, 민감 경로 가림 |
| `scope`, `spec`, `text`, `time`, `ids` | 문서 적용 범위(zod), 기술 스펙 필드, 마크다운→텍스트, KST 날짜, UUIDv7 |

> ADR-0009는 `authorize`를 `auth` 모듈 domain에 둔다고 적었지만, 현재 코드는 여러 모듈이 함께 쓰도록 `shared/authz`에 있다(규칙 자체는 동일).

## 5. 웹 구조 (`apps/web`)

Feature-based(FSD 경량, ADR-0002). 의존은 `app → features → shared` 단방향이다.

```
apps/web/src/
├─ proxy.ts                 # Next 16 proxy: /api/* rewrite, 미로그인 → /login?next=
├─ app/
│  ├─ layout.tsx
│  ├─ (auth)/login, signup
│  ├─ (shell)/…             # 앱 셸(사이드바·상단 바·⌘K·할 일·채팅 독) 아래 화면
│  │   principles · baselines(radar) · adrs(timeline·graph) · reviews · compliance(campaigns·assessments)
│  │   advisor · projects · systems/[id]/{reviews,compliance} · admin/{users,taxonomy,audit,review-gates,compliance-templates,ai}
│  └─ (print)/…/print       # 반출용 인쇄 화면(워터마크)
├─ features/                # 영역별 화면·훅·API 호출
│  adrs · advisor(surface = A2UI 렌더러) · audit · auth · baselines · chat · comments · compliance
│  dashboard · inbox · principles · projects · reviews · taxonomy · users
├─ shared/
│  ├─ lib/api               # client.ts(브라우저), server.ts(서버 컴포넌트), problem.ts(problem+json → ApiError), unwrap
│  ├─ lib/query             # TanStack Query provider
│  ├─ lib/…                 # datetime(KST), safe-next(리다이렉트 검증), search-params 등
│  ├─ review                # 영역 공통 검토 UI: 결재 레일, 검토 요청, 재검토 패널, 버전 비교, 자동 저장, 충돌 대화상자
│  ├─ ui                    # 버튼·필드·배지 등 + motion/(스프링 모션 컴포넌트), markdown, agent-steps
│  └─ styles
├─ i18n/request.ts          # locale ko, timeZone Asia/Seoul
└─ messages/ko.json
```

`apps/web/eslint.config.mjs`의 금지 규칙:

| 규칙 | 메시지 |
| --- | --- |
| feature → app | "features는 app에 의존하지 않는다" |
| feature → 다른 feature | "feature끼리 직접 import하지 않는다" (여러 영역이 쓰는 검토 UI가 `shared/review`에 있는 이유) |
| shared → app·features | "shared는 app·features에 의존하지 않는다" |
| JSX 리터럴 문자열 | `i18next/no-literal-string`(jsx-only, `alt`·`title`·`placeholder`·`label`·`aria-label` 포함) → 문자열은 `messages/ko.json` |

데이터 접근 원칙: 컴포넌트에서 직접 `fetch`하지 않고 TanStack Query 훅 + 생성 클라이언트를 쓴다(ADR-0002). 예외는 채팅 SSE 수신
(`features/chat/use-chat-stream.ts`)처럼 스트림을 직접 읽어야 하는 곳이다 **[확인 필요: 리팩터링 중이라 세부 구현은 바뀔 수 있음]**.
화면 자동 갱신 요청은 `x-passive: 1` 헤더(`PASSIVE_HEADERS`)를 붙여 세션 활동으로 치지 않게 한다.
