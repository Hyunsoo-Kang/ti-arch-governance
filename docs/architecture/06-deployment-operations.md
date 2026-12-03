# 06. 배포와 운영

[← 목차](README.md)

## 1. 저장소 구조

pnpm 워크스페이스 모노레포(ADR-0001). Node `>=22.12`(`.nvmrc` 22), pnpm 10.20, TypeScript 6.

```
architecture_governance/
├─ apps/
│  ├─ api/                    # NestJS. Vercel 프로젝트 1
│  │  ├─ src/                 # modules/, shared/, openapi.json
│  │  ├─ prisma/              # schema/*.prisma, migrations/0001~0032, seed.ts, local-init.sql
│  │  ├─ scripts/             # openapi, seed:*, auth:issue-code, dev:*, advisor:smoke, judge-smoke
│  │  ├─ test/                # 통합 테스트(Testcontainers)
│  │  ├─ prisma.config.ts     # 마이그레이션은 MIGRATION_DATABASE_URL
│  │  └─ vercel.json          # framework nestjs, hnd1, crons
│  └─ web/                    # Next.js. Vercel 프로젝트 2
│     ├─ src/                 # app/, features/, shared/, i18n/, messages/, proxy.ts
│     ├─ e2e/                 # Playwright (+ axe)
│     └─ vercel.json          # framework nextjs, hnd1
├─ packages/
│  ├─ api-client/             # @tig/api-client: openapi.json → schema.d.ts + openapi-fetch
│  └─ config/                 # @tig/config: 공유 ESLint·TS·Prettier 설정
├─ docs/  adr/ · architecture/ · design/ · guides/
├─ specs/001~012/             # SpecKit 산출물(spec, plan, research, data-model, contracts, tasks, quickstart)
├─ .specify/memory/constitution.md
└─ .github/workflows/ ci.yml · e2e.yml
```

루트 스크립트: `dev`(api·web 병렬), `build`, `typecheck`, `lint`, `format:check`, `test`, `test:int`, `test:e2e`, `openapi:check`.

## 2. CI

```mermaid
flowchart LR
  subgraph ci["ci.yml — PR·main push (약 3분)"]
    direction TB
    a["pnpm install --frozen-lockfile"] --> b["psql local-init.sql<br/>(app_rw 역할)"]
    b --> c["format:check"] --> d["typecheck"] --> e["lint<br/>(경계·i18n 규칙 포함)"] --> f["test (단위)"]
    f --> g["openapi:check<br/>명세 diff"] --> h["migrate deploy → db seed →<br/>migrate diff --exit-code<br/>(스키마 드리프트)"] --> i["test:int<br/>(Testcontainers)"]
  end
  subgraph e2e["e2e.yml — main 대상 PR·수동·매일 03:00 KST (약 15분)"]
    direction TB
    j["migrate deploy + seed"] --> k["playwright install chromium"] --> l["test:e2e"]
  end
```

- 두 워크플로 모두 `postgres:17` 서비스 컨테이너, `MAIL_DRIVER=capture`·`SMS_DRIVER=capture`, CI 전용 더미 비밀값을 쓴다.
- E2E는 `main` 대상 PR마다 돌아 병합 전 게이트가 된다(헌장: 병합 전 E2E 통과). 수동 실행과 매일 03:00 KST 야간 실행도 그대로 둔다.
- 테스트 도구(ADR-0005): Vitest(api·web), `@nestjs/testing` + Testcontainers(PostgreSQL), Playwright + `@axe-core/playwright`.
  AI는 각본 모델(`AI_PROVIDER=scripted`)로 에이전트 루프 전체를 결정적으로 돌린다.

## 3. Vercel 프로젝트 2개

| 프로젝트 | 루트 | 프레임워크 | 리전 | 비고 |
| --- | --- | --- | --- | --- |
| web | `apps/web` | Next.js | `hnd1`(도쿄) | `proxy.ts`가 `/api/*`를 `API_ORIGIN`으로 rewrite |
| api | `apps/api` | NestJS(Vercel 지원) | `hnd1`(DB와 같은 도쿄, ADR-0014) | Cron 3개, `waitUntil`(Fluid compute 기본 최대 300초) |

- 브라우저는 web 도메인만 호출한다(같은 출처 쿠키, CORS 없음).
- Git 연동 빌드 설정(루트 디렉터리, 빌드 명령)은 Vercel 대시보드 값이라 저장소에서 확인할 수 없다 **[확인 필요]**.
- Preview 배포의 DB 분리 정책은 미결이다. Neon 브랜치를 쓰지 않으므로 Preview가 Production DB를 쓰지 않도록 별도 Supabase 프로젝트나 스키마가
  필요하다(ADR-0014 결과 절).

## 4. 환경 변수 (이름만)

값은 Vercel 암호화 환경 변수와 로컬 `.env.local`(gitignore)에만 둔다. 저장소에는 `.env.example`만 있다. API는 기동 시
`apps/api/src/shared/config/config.schema.ts`(zod)로 검증하고 잘못되면 기동을 거부한다.

### API (`apps/api`)

| 변수 | 필수 | 용도·제약 |
| --- | --- | --- |
| `NODE_ENV` | 기본 development | `production`이면 `capture`·`scripted`·`local` 드라이버 거부 |
| `PORT` | 기본 4000 | 로컬 서버 포트 |
| `DATABASE_URL` | 필수 | 앱 접속(`app_rw`, Supabase 트랜잭션 풀러 6543) |
| `MIGRATION_DATABASE_URL` | 마이그레이션 시 | 소유자 역할, 세션 풀러 5432(`prisma.config.ts`) |
| `INTERNAL_PROXY_SECRET` | 필수(16자 이상) | 웹 프록시가 붙인 `x-client-ip` 신뢰 판정(web과 같은 값) |
| `CRON_SECRET` | 선택(16자 이상) | Vercel Cron Bearer. 없으면 cron 엔드포인트 모두 401 |
| `ALLOWED_EMAIL_DOMAINS` | 필수 | 가입·로그인 허용 회사 도메인(쉼표 목록) |
| `ALLOWED_ORIGINS` | 필수 | 상태 변경 요청의 허용 Origin(쉼표 목록, URL) |
| `BOOTSTRAP_ADMIN_EMAILS` | 선택 | 가입 시 관리자 역할을 받을 계정 |
| `FIXED_CODE_EMAILS`, `FIXED_CODE` | 선택(함께) | 공용 운영 관리자 고정 코드(ADR-0017) |
| `AUTH_CODE_PEPPER` | 필수(32자 이상) | 인증 코드 HMAC 키 |
| `SESSION_IDLE_HOURS`, `SESSION_ABSOLUTE_HOURS` | 기본 168 | 세션 무활동·최대 시간 |
| `PII_ENCRYPTION_KEY` | 필수(32자 이상) | 휴대폰 번호 AES-256-GCM |
| `MAIL_DRIVER` | 필수 | `smtp` / `twilio` / `resend` / `capture` |
| `MAIL_FROM` | 필수 | 발신자(SMTP는 `SMTP_USER`와 같은 주소) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | smtp일 때 | 기본 `smtp.gmail.com:465` |
| `RESEND_API_KEY` | resend일 때 | 미사용 어댑터(코드에 남김) |
| `SMS_DRIVER` | 기본 capture | `twilio` / `bypass` / `capture` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET` | twilio일 때 | Twilio API 키 |
| `TWILIO_SMS_FROM` 또는 `TWILIO_MESSAGING_SERVICE_SID` | SMS twilio일 때 | 발신 번호 또는 메시징 서비스 |
| `AI_PROVIDER` | 기본 live | `live` / `scripted`(테스트·E2E 전용) |
| `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY` | 선택 | 키가 없는 제공자는 쓸 수 없음 |
| `TYPESAFE_API_KEY` | 선택 | 011 보정 판정. 비우면 판정 없이 동작 |
| `OBJECT_STORAGE` | 선택 | `supabase` / `local`. 비우면 첨부 비활성 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | supabase일 때 | 서비스 키는 서버 환경 변수에만 |
| `LOCAL_STORAGE_DIR` | 기본 `.local-storage` | local 저장소 경로 |
| `LOG_LEVEL` | 기본 info | pino 로그 수준(스키마 밖, `logger.ts`) |
| `VERCEL` | 플랫폼 제공 | 있으면 `VercelRunner`(`waitUntil`) 사용 |

### 웹 (`apps/web`)

| 변수 | 용도 |
| --- | --- |
| `API_ORIGIN` | API 프로젝트 주소(proxy rewrite·서버 컴포넌트 호출) |
| `INTERNAL_PROXY_SECRET` | API와 같은 값 |

### 테스트 전용

`E2E_EMAIL_DOMAIN`, `E2E_ISOLATED`(로컬 격리 실행, [`docs/guides/e2e-local.md`](../guides/e2e-local.md)), `CI`.

## 5. 마이그레이션

- 스키마 변경은 Prisma 마이그레이션으로만 한다(헌장). 스키마는 `prisma/schema/*.prisma`(다중 파일), 마이그레이션 SQL은 손으로 다듬을 수 있다
  (트리거·권한·데이터 이전 포함).
- 로컬: `apps/api/.env.local`의 `MIGRATION_DATABASE_URL`(소유자)로 `pnpm --filter api exec prisma migrate deploy` 후 `prisma db seed`(기준 데이터:
  부문·조직·분류·기술). 시연 데이터는 `seed:dev`, `seed:principles`, `seed:baselines demo` 등(각 spec `quickstart.md`).
- CI: `migrate deploy` → `db seed` → `migrate diff --from-config-datasource --to-schema prisma/schema --exit-code`로 스키마 드리프트를 검사한다.
- 권한: 새 테이블은 0001의 기본 권한으로 `app_rw`에 부여된다. 그래서 마이그레이션은 반드시 **소유자 역할**로 실행한다. 감사 테이블 권한 회수와
  Supabase `anon`·`authenticated` 권한 회수(0007)도 마이그레이션에 있다.
- 지금까지 마이그레이션은 추가 위주(새 테이블·컬럼·제약)이며, 데이터 변환은 0017(BSL 본문 `baseline@1` 변환)처럼 일회성 SQL로 마이그레이션 안에 둔다.

## 6. 운영 반영 순서

007~012 반영 기록(`specs/007-ai-architecture-advisor/quickstart.md` "운영 반영 기록")에 따른 순서다.

```mermaid
flowchart TB
  a["1. feature 브랜치를 main 위로 rebase<br/>CI 통과 · 리뷰 1인 이상"] --> b["2. 운영 DB(Supabase)에 마이그레이션 적용<br/>prisma migrate deploy (MIGRATION_DATABASE_URL, 담당자가 직접)"]
  b --> c["3. prisma migrate diff로 스키마 차이 없음 확인"]
  c --> d["4. 새 환경 변수·버킷 등 외부 설정<br/>(Vercel 대시보드 · Supabase 대시보드, 값은 저장소·대화에 남기지 않음)"]
  d --> e["5. main fast-forward 병합 · push"]
  e --> f["6. Vercel이 web · api 배포"]
  f --> g["7. 확인: 로그인, /api/docs 세션 요구, 신규 기능 스모크"]
```

**DB를 먼저 올리는 이유**: 새 코드는 새 테이블·컬럼을 전제로 하므로, 코드가 먼저 배포되면 그 사이 요청이 실패한다. 마이그레이션이 추가만 하는 한
이전 코드는 새 스키마에서도 동작하므로 DB 선행이 안전하다. 컬럼 삭제·이름 변경처럼 이전 코드와 호환되지 않는 변경은 이 순서만으로는 안전하지 않다
(확장 → 이전 → 축소 단계로 나눠야 한다).

이력 규칙(헌장): 커밋은 `feat`/`fix`/`chore`/`docs` 한 줄, AI 작성 표기 없음, feature 1개 = 브랜치 1개(`NNN-slug`), `main`은 rebase +
fast-forward로 선형 유지.

## 7. 운영 도구와 절차

| 작업 | 명령·위치 |
| --- | --- |
| 관리자 본인 비상 코드 | `pnpm --filter api auth:issue-code <이메일>` (운영 DB 권한자만) |
| 사용자 비상 코드 | 웹 관리자 화면 → `POST /admin/emergency-codes`(감사 기록) |
| AI 설정(모델·한도·판정 스위치·배치) | 웹 `admin/ai` → `PUT /admin/ai/settings`(If-Match) |
| 부문 외부 전송 차단 | 웹 `admin/ai` → `PUT /admin/ai/settings`의 `divisions[].externalTransfer`(→ `ai_division_policy`) |
| AI 실제 모델 스모크 | `pnpm --filter api advisor:smoke`, `scripts/judge-smoke.ts` |
| 개발 메일·문자 확인 | `mail:last`, `sms:last`(capture 드라이버) |

## 8. 알려진 함정

### Vercel 빌드의 타입 검사와 전역 `Response`

Vercel 빌드 환경의 타입 검사는 전역 `fetch`의 `Response`에 `ok`·`status`가 없는 것으로 본 적이 있다(커밋 `bd8088b`, `f0bcb74`, `60cf8bd`).
그래서 API의 외부 호출 어댑터는 전역 `Response` 타입에 기대지 않고 **필요한 형태만 정의한 타입**을 쓴다.

- `apps/api/src/shared/http/fetcher.ts`: `FetchResponse { ok, status, json() }`과 `Fetcher` 타입, `fetch(...) as unknown as Promise<FetchResponse>`.
- TypeSafe 판정 어댑터(`typesafe-judge.ts`)·저장소 어댑터도 같은 방식이다.
- 새 외부 HTTP 어댑터를 만들 때 `Response`를 직접 쓰면 로컬 `tsc`는 통과해도 Vercel 빌드가 실패할 수 있다.

### 사내망 TLS 가로채기 → `--use-system-ca`

사내망에서는 TLS 검사 장비가 인증서를 바꿔 끼워, Node 기본 CA 묶음만 믿는 프로세스가 외부 HTTPS(Anthropic·Google·TypeSafe·Supabase 등)에
접속하지 못한다. API 개발 서버는 운영체제 인증서 저장소를 믿도록 `node --use-system-ca`로 띄운다(`apps/api/package.json`의 `dev`, 011 커밋 `0469d6d`).

- `dev` 외의 스크립트(`advisor:smoke`, `seed:*`, `start:e2e`)에는 이 옵션이 없다. 사내망에서 외부 API를 부르는 스크립트가 인증서 오류를 내면
  `NODE_OPTIONS=--use-system-ca`를 주거나 같은 옵션을 붙인다 **[확인 필요: 스크립트별 재현 여부]**.
- Vercel 운영 환경에는 해당하지 않는다.

### 그 밖에

- **데코레이터 메타데이터**: Vercel 빌드가 `emitDecoratorMetadata` 결과를 만들지 않을 수 있어, 주입은 `@Inject(토큰)`, 본문 검증은 `@ValidBody(Dto)`로 명시한다(ADR-0014).
- **명세는 커밋 파일**: 컨트롤러·DTO를 바꾸면 `pnpm --filter api openapi`로 `openapi.json`을 다시 만들고 api-client도 재생성한다. 안 하면 CI `openapi:check`가 실패한다.
- **Supabase Data API**: 권한은 0007로 회수했지만 대시보드에서도 Data API를 끄는 것이 이중 장치다(ADR-0014).
- **SSE 버퍼링**: Vercel rewrite 경유 SSE가 버퍼링되면 웹에 스트리밍 전달 라우트를 두는 대안이 ADR-0025에 있다. 끊겨도 폴링 경로가 있어 기능은 유지된다.
- **Cron 요금제**: Hobby 요금제 Cron은 하루 1회 제한이 있다(ADR-0008). 현재 3개 모두 하루 1회 일정이다.
- **`next build`와 `next-env.d.ts`**: 로컬 격리 E2E의 빌드가 이 파일을 고쳐 쓰므로 되돌린다([e2e-local.md](../guides/e2e-local.md)).
