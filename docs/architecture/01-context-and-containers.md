# 01. 시스템 컨텍스트와 컨테이너

[← 목차](README.md)

## 1. 시스템 컨텍스트 (C4 L1)

```mermaid
flowchart LR
  user["사용자<br/>(아키텍트·공통개발·수행팀·영업·관리자·감사자)"]
  sys["TI 아키텍처 거버넌스<br/>플랫폼"]
  mail["메일 발송<br/>Gmail SMTP (MVP)"]
  sms["문자 발송<br/>Twilio (MVP는 bypass)"]
  ai["AI 제공자<br/>Anthropic Claude (기본)<br/>Google Gemini (대체)"]
  jev["TypeSafe Jev<br/>보정 판정 API"]
  storage["Supabase Storage<br/>비공개 버킷"]
  db[("Supabase PostgreSQL 17<br/>AWS 도쿄")]
  cron["Vercel Cron"]

  user -- "HTTPS (브라우저)" --> sys
  sys -- "가입·로그인 코드" --> mail
  sys -. "문자 코드(설정 시)" .-> sms
  sys -- "권고·채팅·배치 (가린 텍스트)" --> ai
  sys -. "판정 (키가 있을 때)" .-> jev
  sys -- "서명 URL 발급·읽기" --> storage
  user -- "첨부 PUT (서명 URL)" --> storage
  sys --> db
  cron -- "작업 3개·각 하루 1회 GET (Bearer)" --> sys
```

| 외부 시스템 | 용도 | 근거 |
| --- | --- | --- |
| Supabase PostgreSQL 17 (도쿄 `ap-northeast-1`) | 유일한 데이터 저장소. 앱은 `app_rw` 역할 + 트랜잭션 풀러, 마이그레이션은 소유자 + 세션 풀러 | ADR-0014 |
| Supabase Storage | 007 첨부(RFP 등) 비공개 버킷 `advisor-attachments` | ADR-0024 |
| Gmail SMTP | 가입·로그인 코드 메일(`MAIL_DRIVER=smtp`). 대안 어댑터: `twilio`, `resend`, `capture`(개발) | ADR-0015, 0016 |
| Twilio Messages | 문자 코드(`SMS_DRIVER=twilio`). MVP는 `bypass`(발송 안 함, 로그인 코드는 메일) | ADR-0013, 0016 |
| Anthropic / Google (Vercel AI SDK) | 권고·채팅·A2UI 배치. 기본 `claude-sonnet-5-5`(관리 설정 `ai_settings`), 대체 제공자는 키가 있을 때만 | ADR-0023 |
| TypeSafe Jev (`api.typesafe.ai`) | 011 보정 판정(인용 뒷받침·범위 신뢰도·ADR 점수·컴플라이언스 사전 판정). 실패해도 흐름은 계속 | spec 011, ADR-0028 |
| Vercel Cron | 기준선 퇴출 기한, 리뷰 지적 기한, 컴플라이언스 기한 점검 | `apps/api/vercel.json` |

## 2. 컨테이너 (C4 L2)

```mermaid
flowchart TB
  subgraph browser["브라우저"]
    spa["Next.js 클라이언트 컴포넌트<br/>TanStack Query + @tig/api-client<br/>(baseUrl = 같은 출처)"]
  end

  subgraph vweb["Vercel 프로젝트: apps/web (hnd1)"]
    proxy["proxy.ts<br/>/api/* → API_ORIGIN 재작성<br/>x-internal-proxy-secret, x-client-ip 부착<br/>세션 쿠키 없으면 /login"]
    rsc["App Router 서버 컴포넌트<br/>serverApi(): API_ORIGIN 직접 호출<br/>쿠키·비밀 헤더 전달"]
  end

  subgraph vapi["Vercel 프로젝트: apps/api (NestJS, hnd1)"]
    mw["TraceMiddleware · OriginMiddleware"]
    guard["SessionGuard (APP_GUARD)"]
    mods["도메인 모듈 15개<br/>(02. 컴포넌트)"]
    bg["BackgroundRunner<br/>Vercel waitUntil"]
    docs["/api/docs (Scalar)<br/>운영은 세션 필요"]
    cronep["/api/v1/internal/cron/*"]
  end

  db[("Supabase PostgreSQL")]
  st["Supabase Storage"]
  ext["SMTP · Twilio · Anthropic · Google · TypeSafe"]
  vcron["Vercel Cron"]

  spa -- "/api/v1/... (same-origin, 쿠키)" --> proxy
  spa -- "페이지 요청" --> rsc
  proxy -- "rewrite" --> mw
  rsc -- "HTTPS" --> mw
  mw --> guard --> mods
  mods -- "Prisma 7 + @prisma/adapter-pg" --> db
  mods --> bg
  mods -- "REST (fetch)" --> st
  mods -- "어댑터" --> ext
  spa -- "서명 URL PUT" --> st
  vcron -- "Authorization: Bearer CRON_SECRET" --> cronep
```

| 컨테이너 | 기술 | 책임 |
| --- | --- | --- |
| 웹 (`apps/web`) | Next.js 16 App Router, React 19, Tailwind 4, Radix, TanStack Query, next-intl, React Hook Form + zod | 화면, 같은 출처 API 프록시(`proxy.ts`), 서버 컴포넌트 데이터 로딩, 인쇄(워터마크) 화면 |
| API (`apps/api`) | NestJS 12(Express), Prisma 7, class-validator, pino, Vercel AI SDK 7, `@vercel/functions` | 모든 업무 규칙·권한·감사, OpenAPI 명세, AI 에이전트 실행, cron 엔드포인트 |
| DB | PostgreSQL 17 (Supabase), 확장 `citext`·`pg_trgm`(0001 마이그레이션) | 산출물·감사·세션·AI 진행 기록 |
| 객체 스토리지 | Supabase Storage(운영) / 로컬 파일 시스템(개발·E2E) | 첨부 원본 |
| 계약 패키지 (`packages/api-client`) | openapi-typescript + openapi-fetch | 명세에서 생성한 타입·클라이언트(웹 전용) |

### 요청 경로 두 갈래

1. **브라우저 → 웹 `/api/*` → API**: 클라이언트 컴포넌트는 `createApiClient({ baseUrl: '' })`로 같은 출처를 호출한다. `proxy.ts`가
   `API_ORIGIN`으로 rewrite하면서 `x-internal-proxy-secret`과 `x-client-ip`를 붙인다. 쿠키가 같은 출처에 머물러 CORS·`SameSite=None`이
   필요 없다(ADR-0008).
2. **서버 컴포넌트 → API**: `shared/lib/api/server.ts`의 `serverApi()`가 `API_ORIGIN`을 직접 부르며 요청 쿠키·`x-forwarded-for`·내부 비밀을
   전달한다. 5xx는 던져서 `error.tsx`로 보낸다.

### 내부 프록시 비밀의 역할

`INTERNAL_PROXY_SECRET`은 **인증 수단이 아니다.** API의 `TraceMiddleware`가 이 헤더를 상수 시간 비교(`sameSecret`)로 확인한 경우에만
`x-client-ip`를 신뢰하고, 아니면 소켓 주소를 쓴다(`shared/request-context/client-ip.ts`). 이 IP는 감사 이력과 접속 주소당 발송 제한에 쓰인다.
인증은 항상 세션 쿠키로 한다. 로그(pino)는 이 헤더·쿠키·Authorization을 가린다.

### 상태 변경 요청 보호

`OriginMiddleware`가 GET·HEAD·OPTIONS가 아닌 요청의 `Origin`을 `ALLOWED_ORIGINS`와 대조한다. `Origin`이 없는 요청(서버 간 호출)은 통과한다.
쿠키는 `SameSite=Lax`라 교차 사이트 POST에 실리지 않는다.

## 3. 인증과 세션

정책 근거: ADR-0007(이메일 코드), 0009(DB 세션), 0010(브라우저 결합·비상 코드), 0013(문자·7일 세션), 0016(MVP: 문자 bypass, 로그인 코드는 메일),
0017(운영 관리자 고정 코드). 목표 방식은 회사 Google Workspace OIDC이며, 바뀌어도 같은 회사 이메일 계정·권한을 잇도록 `auth_identity`를 둔다.

| 요소 | 내용 |
| --- | --- |
| 가입 | 이름·회사 이메일·휴대폰·조직(담당·팀)·직무. 같은 챌린지로 **이메일 코드 + 문자 코드**를 보내 둘 다 맞아야 가입(`/auth/signup/email-code`, `/sms-code`, `/check`, `/verify`). `bypass`면 문자 코드는 6자리 숫자면 통과 |
| 로그인 | `/auth/login/code` → 코드 발송(`bypass`면 메일, `twilio`면 등록 번호로 문자) → `/auth/login/verify` |
| 코드 규칙 | 6자리, 10분 유효, 1회용, 챌린지당 5회 시도. 발송: 이메일당 1분 1회·1시간 5회, 접속 주소당 1시간 20회. 코드는 HMAC(`AUTH_CODE_PEPPER`)으로만 저장 |
| 브라우저 결합 | 코드 요청 시 `tig_challenge` 쿠키 발급. 확인에 이메일·코드·챌린지 모두 필요 |
| 세션 | 쿠키 `tig_session`(HttpOnly, Secure, SameSite=Lax), 256비트 랜덤 토큰, DB엔 SHA-256만. 기본 무활동 168시간·최대 168시간(`SESSION_IDLE_HOURS`·`SESSION_ABSOLUTE_HOURS`). `x-passive: 1` GET(화면 자동 갱신)은 활동으로 치지 않음 |
| 요청 인증 | 전역 `SessionGuard`: 쿠키 → `SessionService.resolve` → `SubjectReader.load`(활성 역할 부여로 주체 구성) → `req.subject`. 비활성 사용자는 거부. `@Public()` 핸들러만 예외 |
| 비상 코드 | 관리자가 사용자의 유효 챌린지에 30분짜리 코드를 설정(`POST /admin/emergency-codes`), 감사 기록. 관리자 본인은 운영자 스크립트(`auth:issue-code`) |
| 고정 코드 | `FIXED_CODE_EMAILS`에 든 공용 운영 계정만 `FIXED_CODE` 사용(메일 없음). 감사 `auth.code.sent`에 `fixed: true` |
| 부트스트랩 | `BOOTSTRAP_ADMIN_EMAILS`의 계정은 가입 시 관리자 역할 |

시퀀스는 [04. 주요 흐름 §1](04-flows.md#1-로그인)에 있다.

## 4. 서버리스 실행 모델

- API는 Vercel의 NestJS 지원으로 배포되는 함수다(`apps/api/vercel.json`: `framework: nestjs`, `regions: ["hnd1"]`). 상주 워커·인메모리 세션 없음.
- 오래 걸리는 작업(AI 권고 20초~2분, 채팅 생성)은 요청을 먼저 응답하고 `waitUntil`로 같은 함수 호출 안에서 이어 돈다(`VercelRunner`).
  `VERCEL` 환경 변수가 없으면 같은 프로세스 비동기 실행기(`InlineRunner`)를 쓴다(`advisor.module.ts`).
- 진행 상태는 DB에 남기고 화면은 폴링(권고 2초, 채팅 끊김 시 1초)한다. 함수가 도중에 죽으면 읽을 때 시간 초과로 끝낸다(권고 5분, 채팅 90초).
  정리 cron은 없다.
- 크로스 모듈 연쇄 처리는 같은 트랜잭션의 프로세스 내 이벤트(`EventBus`)로 하고, 시간 기반 작업만 Vercel Cron이 맡는다. Outbox는 두지 않는다
  (ADR-0027이 ADR-0004의 Outbox 결정을 대체).
