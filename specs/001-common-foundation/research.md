# Research: 공통 기반 (Common Foundation)

plan의 Technical Context에서 정해야 할 항목을 정리한다. 버전은 구현 시점의 최신 안정 버전으로 고정한다.

## R1. Vercel 배포 구성

- Decision: Vercel 프로젝트 2개(`apps/web`, `apps/api`)로 나눈다. 브라우저는 web 도메인만 호출하고, Next.js
  `rewrites`로 `/api/*`를 api 프로젝트로 넘긴다. → ADR-0008
- Rationale: 쿠키가 같은 출처(first-party)에서만 오가므로 CORS·서드파티 쿠키 문제가 없다. 프로젝트별로 빌드·
  로그·환경 변수가 분리되고, NestJS는 Vercel의 NestJS 지원으로 별도 어댑터 없이 함수로 배포된다.
- Alternatives:
  - 단일 프로젝트(Next.js Route Handler 안에 NestJS 탑재): 빌드가 얽히고 NestJS 부트스트랩을 직접 관리해야 해 기각.
  - api를 별도 도메인으로 직접 호출: CORS와 크로스 사이트 쿠키(SameSite=None) 설정이 필요해 기각.
- 요금제: Vercel Hobby는 비상업 용도 전용이므로 Pro를 쓴다.
- 리전: Neon에 서울 리전이 없어 DB를 싱가포르(`aws-ap-southeast-1`)에 두고, api 함수 리전도 싱가포르(`sin1`)로
  맞춘다. 요청 하나가 DB를 여러 번 조회하므로 함수와 DB를 같은 리전에 둔다.
- 접속 주소: api는 web의 rewrite를 거쳐 호출되므로 연결 주소가 프록시 주소다. web의 `proxy`가 `/api/*` 요청에
  `x-client-ip`와 공유 비밀 헤더(`INTERNAL_PROXY_SECRET`)를 붙이고, api는 비밀값이 맞을 때만 그 주소를 쓴다. api
  도메인을 직접 호출한 요청은 연결 주소를 쓴다. `proxy`에서 바꾼 요청 헤더가 rewrite 대상까지 전달되는지는 구현 첫
  단계에서 확인한다.
- Open: 거버넌스 데이터를 외부 서비스(Vercel, Neon, Resend)에 두는 것에 대한 사내 보안 승인. 배포 전에 확인한다.
- 빌드: NestJS DI와 `ValidationPipe`는 데코레이터 메타데이터(`emitDecoratorMetadata`)가 있어야 동작한다. esbuild 계열
  도구(tsx 등)는 이를 만들지 않아 DTO 검증이 조용히 빠진다. 로컬은 `@swc-node/register`, 빌드는 `tsc`를 쓰고, Vercel
  배포 빌드도 메타데이터를 만드는지 첫 Preview 배포에서 확인한다.

## R2. 데이터베이스와 연결

- Decision: Neon PostgreSQL(Vercel Marketplace 연동), Prisma + `@prisma/adapter-pg`, 풀링 엔드포인트 연결.
  Preview 배포마다 Neon 브랜치를 만든다. → ADR-0008
- Rationale: 헌장의 "서버리스용 DB 연결"을 충족한다. 같은 `pg` 어댑터를 Testcontainers PostgreSQL에도 써서
  운영과 테스트의 연결 경로가 같다. Neon 브랜치로 Preview·Production DB가 분리된다.
- DB 계정을 둘로 나눈다. 앱은 `DATABASE_URL`(역할 `app_rw`, 감사 테이블은 INSERT·SELECT만)로, 마이그레이션은
  `MIGRATION_DATABASE_URL`(소유자 역할, 풀링 없는 직접 연결)로 접속한다.
- Alternatives:
  - `@prisma/adapter-neon`(HTTP/WebSocket): 테스트에서 다른 드라이버를 써야 해 기각.
  - Supabase: 인증·스토리지 등 쓰지 않을 기능이 많아 기각.

## R3. 인증 코드 전달(문자·메일)

- Decision: MVP는 Twilio로 보낸다. 문자는 Messages API, 메일은 Comms Email API(`comms.twilio.com/v1/Emails`)이며 같은
  API 키(`SK…`)로 인증한다. 가입은 이메일·문자 코드 두 개, 로그인은 문자 코드 하나다. 개발·E2E는 `capture`를 쓴다.
  → ADR-0013(ADR-0012의 Gmail SMTP를 대체, SMTP 어댑터는 대안으로 남김)
- Rationale: 사내 메일 스팸 필터를 로그인 경로에서 피하고, 문자와 메일을 한 서비스·한 키로 다룬다. 회사 GWS·GCP 연동이
  승인되면 Google 로그인으로 옮긴다.
- Alternatives: Gmail SMTP(ADR-0012), Resend·SendGrid(별도 계정·DNS), 이메일 코드만(사내 스팸 필터 위험).
- 변경(2026-11-20): Twilio 체험 계정은 메일 본문을 직접 만들 수 없어 MVP 메일은 Gmail SMTP로 보낸다(ADR-0015).
- Risk: 체험 계정은 인증한 번호로만 보내고 문구가 붙는다. 한국 번호로 가는 국제 문자는 지연·차단될 수 있어 배포 전에
  실제 번호로 확인한다(SC-001). 막힌 사용자는 비상 코드(R16)로 로그인한다.

## R4. 인증 코드 저장과 검증

- Decision:
  - 6자리 코드를 `crypto.randomInt`로 만들고, 서버 비밀값(`AUTH_CODE_PEPPER`)을 키로 한 HMAC-SHA256만 저장한다.
    비교는 상수 시간으로 한다.
  - 코드를 요청하면 256비트 랜덤 값(챌린지)을 `tig_challenge` 쿠키(`HttpOnly`, 10분)로 주고 DB에는 그 SHA-256을
    코드와 함께 저장한다. 코드 확인은 이메일·코드·챌린지 쿠키가 모두 맞아야 한다(FR-002d).
  - 시도 횟수는 챌린지별로 센다. 같은 브라우저가 코드를 다시 요청하면 그 브라우저의 이전 코드만 무효가 된다.
  - 발송 제한은 인증 코드 테이블의 행으로 판정한다. 이메일당 1분 1회·1시간 5회, 접속 주소당 1시간 20회.
- Rationale: 6자리는 경우의 수가 100만이라 일반 해시는 무차별 대입으로 되돌릴 수 있다. 비밀 키 HMAC은 DB가 유출돼도
  키 없이는 되돌릴 수 없다. 챌린지가 없으면 제3자가 남의 이메일로 코드를 요청하거나 틀린 코드를 넣어 로그인을 막을 수
  있다. 별도 Redis 없이 DB만으로 제한을 판정한다(헌장 V).
- Alternatives: bcrypt/argon2(짧은 수명 코드에 비해 과함), Redis 기반 rate limit(인프라 추가), 로그인 링크(메일
  보안 장비가 링크를 미리 열어 소진시킬 수 있음).
- Residual risk: 제3자가 남의 이메일 발송 한도(1시간 5회)를 소진시킬 수 있다. 접속 주소 제한으로 줄이고, 막힌
  사용자는 비상 코드(R16)를 쓴다.

## R5. 세션

- Decision: DB 세션. 로그인 성공 시 256비트 랜덤 토큰을 `HttpOnly; Secure; SameSite=Lax; Path=/` 쿠키로 주고,
  DB에는 토큰의 SHA-256만 저장한다. → ADR-0009, ADR-0010
  - 무활동·최대 유지 시간은 설정값이다. MVP는 7일, 운영 전환 시 2시간·12시간(FR-003, ADR-0013).
  - 요청마다 세션을 조회하고 마지막 활동 시각을 갱신한다(1분 단위로만 기록).
  - 알림 갱신처럼 화면이 자동으로 보내는 요청은 활동 시각을 갱신하지 않는다. 클라이언트가 `x-passive: 1` 헤더를
    붙이고, 서버는 이 헤더가 있고 읽기 요청일 때만 갱신을 건너뛴다.
  - 비활성화·로그아웃은 세션 행을 폐기해 즉시 끊는다.
- Rationale: 헌장의 "인메모리 세션 금지"와 FR-003의 "비활성화 시 즉시 끊김"을 함께 충족한다. JWT는 즉시 폐기가
  어렵다. 자동 요청을 활동으로 치면 탭을 열어 두는 것만으로 세션이 끝나지 않는다.
- Alternatives: JWT + 폐기 목록(결국 DB 조회 필요), Auth.js(Next.js 쪽에 인증을 두게 되어 NestJS 권한 판정과
  분리되고, 이메일 코드 방식 커스터마이징이 번거로움).
- CSRF: `SameSite=Lax` + 상태 변경 요청은 JSON만 받고 `Origin` 헤더를 허용 출처와 대조한다.

## R6. 권한 판정

- Decision: `domain`에 순수 함수 정책 `authorize(subject, action, resource)`를 두고, 목록 조회는 같은 규칙에서
  만든 부문 필터를 SQL 조건으로 적용한다. 주체(subject)는 요청마다 DB의 활성 역할 부여에서 만든다. → ADR-0009
- Rationale: 역할×부문 조합, 작성자 읽기(FR-011), 역할 미지정(FR-010) 같은 규칙을 DB 없이 단위 테스트할 수 있다.
  요청마다 DB에서 읽으므로 권한 변경이 다음 요청부터 바로 적용된다(SC-003).
- Alternatives: CASL(규칙 DSL 학습 비용, SQL 필터 변환을 따로 해야 함), DB Row-Level Security(Prisma 연결 풀과
  세션 변수 관리가 복잡).
- 거부 응답은 존재 여부를 숨기기 위해 다른 부문 산출물에 404를 쓴다. 거부는 매번 감사 이력에 남기고, 반복 여부는
  조회할 때 묶어 본다(FR-015).
- 승인된 적 없는 버전은 작성자·담당자·해당 부문 아키텍트·관리자·감사자·영역이 지정한 참여자만 본다(FR-015a).

## R7. 산출물 ID 발급

- Decision: `(유형, 영역)`별 카운터 행을 트랜잭션 안에서 `UPDATE … SET next = next + 1 RETURNING`으로 증가시켜
  ID를 만든다. 번호는 4자리 0 채움이며 9999를 넘으면 자릿수를 늘린다.
- Rationale: 행 잠금으로 동시 생성에도 중복이 없다. 롤백 시 번호가 빌 수 있으나 ID는 고유성만 보장하면 된다.
- Alternatives: PostgreSQL 시퀀스(유형·영역 조합마다 시퀀스가 필요), `MAX()+1`(동시성 문제).

## R8. 감사 이력 불변성

- Decision: `audit_entry` 테이블에 UPDATE·DELETE·TRUNCATE를 거부하는 트리거를 마이그레이션으로 만든다. 앱 DB 역할은
  이 테이블에 INSERT·SELECT만 갖는다. 감사 기록은 업무 변경과 같은 트랜잭션에서 남긴다.
- Rationale: 앱 코드 버그나 SQL 실수로도 지울 수 없게 DB에서 막는다(SC-006). 같은 트랜잭션이라 변경과 기록이
  어긋나지 않는다.
- Alternatives: 앱 계층에서만 금지(우회 가능), 별도 로그 저장소(조회 필터 구현 부담).
- 로그인 실패 등 업무 트랜잭션이 없는 행위는 단독으로 기록한다.

## R9. 재검토 필요 전파와 알림

- Decision: 상위 산출물의 새 버전 승인 트랜잭션 안에서 프로세스 내 이벤트 핸들러가 참조와 하위 승인 버전에 "재검토
  필요" 표시를 붙이고 담당자 할 일과 앱 알림을 만든다. 표시는 상태 전이가 아니다. 하위 버전의 상태는 `approved` 그대로다.
  001에서는 Outbox·Cron을 쓰지 않는다.
- Rationale:
  - 상태를 바꾸면 "승인된 것만 보는" 영업·역할 미지정 사용자에게서 문서가 사라지고, 상태 기준 불변 규칙이 풀린다.
    헌장 원칙 I도 "표시한다"로 규정한다.
  - 알림이 앱 안에만 있으므로(가정) 트랜잭션 밖 작업이 없다. 즉시 반영되어 SC-005(1분 이내)를 넘게 충족한다.
  - Outbox는 메일·외부 연계 알림이 생기는 영역 spec에서 도입한다(헌장 V).
- Alternatives: `needs_review` 상태 전이(위 문제), Outbox + Vercel Cron(지금은 필요 없음).
- 본문 불변은 상태가 아니라 "승인 시각이 있는 버전"으로 판정한다.

## R10. 전역 검색

- Decision: PostgreSQL `pg_trgm` GIN 인덱스로 산출물 ID·제목을 부분 일치 검색하고, R6의 부문 필터를 같은 쿼리에
  적용한다. 화면 이름은 프론트엔드의 정적 목록에서 권한으로 걸러 함께 보여 준다. 최대 20건.
  - 제목은 두 가지를 둔다. 승인본만 볼 수 있는 사용자는 승인 버전 제목(`approvedTitle`)으로, 초안을 볼 수 있는
    사용자는 최신 제목(`searchTitle`)으로 찾는다. 초안 제목이 권한 밖 사용자에게 보이지 않게 하기 위함이다.
  - 2글자 이하 검색어는 trigram 인덱스를 못 쓰고 순차 검색한다. 현재 규모에서는 1초 기준 안이다.
- Rationale: MVP 규모(수천~수만 건)에서 1초 기준(SC-007)을 충분히 넘고 별도 검색 엔진이 필요 없다.
- Alternatives: 전문 검색 엔진(Meilisearch 등, 인프라 추가), `tsvector`(한국어 형태소 분석 미지원).

## R11. 산출물 본문 구조

- Decision: 공통 커널은 버전마다 `title`, `summary`, `body`(JSONB), `bodySchema`(영역·스키마 버전)를 갖는다. 각
  영역 모듈이 zod 스키마로 `body`를 검증하고, 걸러 볼 필드가 필요하면 영역 테이블을 따로 둔다.
- Rationale: 커널이 영역 내용을 몰라도 ID·버전·상태·참조 규칙을 공통 처리한다. 스키마 검증된 구조화 데이터라
  AI 활용 준비(헌장 VII)를 충족한다.
- Alternatives: 영역마다 독립 버전 테이블(규칙 중복, US3 위반 위험), 자유 텍스트 본문(구조화 부족).

## R12. 최초 관리자와 설정값

- Decision: 환경 변수 `BOOTSTRAP_ADMIN_EMAILS`에 있는 이메일은 가입 시 플랫폼 관리자 역할을 받는다. 허용 도메인은
  `ALLOWED_EMAIL_DOMAINS`(쉼표 구분)로 관리한다. 초기 분류 값은 Prisma seed로 넣는다.
- Rationale: 첫 관리자가 없으면 아무도 역할을 부여할 수 없다. 설정을 코드와 분리한다(헌장 II).
- Alternatives: DB에 직접 INSERT(절차가 문서화되지 않음), 첫 가입자를 관리자로(우연에 의존).

## R13. 가입 여부 노출

- Decision: 이미 가입한 이메일로 가입하면 "이미 가입된 이메일입니다. 로그인해 주세요"로, 가입하지 않은 이메일로
  로그인하면 "가입되지 않은 이메일입니다"로 안내한다(spec 엣지 케이스).
- Rationale: 사내 전용 서비스이고 회사 이메일 목록은 사내에 이미 공개된 정보라 열거 위험보다 사용성이 크다. 발송
  제한(R4)으로 대량 조회를 막는다.
- Alternatives: 항상 같은 응답(사용자가 메일을 기다리다 혼란, SC-001a 저해).

## R14. 프론트엔드 실행 구조

- Decision: Next.js App Router. `proxy`(구 middleware)는 세션 쿠키 유무로만 로그인 화면 이동을 처리하고, 권한
  판정은 모두 API가 한다. 서버 컴포넌트는 요청 쿠키를 붙여 API를 호출하고, 클라이언트는 TanStack Query +
  `openapi-fetch`로 같은 출처 `/api`를 호출한다. 테마는 사용자 설정(API)과 쿠키에 함께 저장해 첫 화면부터 깜빡임
  없이 적용한다.
- Rationale: 헌장 II(UI 숨김은 권한 통제가 아니다)와 ADR-0002를 따른다. 테마 쿠키는 SSR 시점에 `data-theme`을
  넣기 위함이다(시안에서 확인한 깜빡임 문제).
- Alternatives: 클라이언트에서만 테마 적용(첫 화면 깜빡임).

## R15. 모션 컴포넌트

- Decision: `docs/design/js/motion-components.js`의 동작을 참고해 React로 새로 구현하고
  `apps/web/src/shared/ui/motion/`에 둔다(ADR-0006). 001에서 쓰는 것은 사이드바 접기, 명령 팔레트(⌘K), 탭,
  세그먼트, 알림 목록이다.
- Rationale: 앱 셸(US5)이 이 컴포넌트들을 필요로 한다. 라이선스가 확인되지 않은 HTML 컴포넌트는 원본 코드를
  복사하지 않는다.
- Resolved(ADR-0018): 라이선스를 확인하지 못해 원본을 저장소에서 뺐다. `docs/design/motion/vendor/`의 원본 53개는 원격 저장소에 올리기 전에 라이선스를
  확인하거나 저장소에서 뺀다.

## R16. 비상 코드

- Decision: 메일을 받지 못하는 사용자를 위해 플랫폼 관리자가 비상 코드를 발급한다(FR-002e). → ADR-0010
  - 사용자가 먼저 가입·로그인 화면에서 코드를 요청해 둔다(메일은 오지 않았지만 챌린지는 만들어진 상태).
  - 관리자가 그 이메일로 비상 코드를 발급하면, 그 이메일의 유효한 챌린지에 새 코드가 설정되고 유효 시간이 30분으로
    늘어나며 시도 횟수가 초기화된다. 코드는 관리자 화면에 한 번만 표시되고, 관리자가 메신저 등으로 전달한다.
  - 사용자는 코드를 요청했던 같은 브라우저에서 그 코드를 입력한다.
  - 관리자 자신이 메일을 받지 못하면 운영자가 서버 스크립트로 같은 발급을 한다.
- Rationale: 챌린지에 묶여 있어 비상 코드가 새어도 요청한 브라우저가 아니면 쓸 수 없다. 가입과 로그인에 같은 방식이
  적용되고, 계정 생성 권한을 관리자에게 따로 줄 필요가 없다. 비밀번호를 만들지 않는다는 헌장 원칙 II를 지킨다.
- Alternatives:
  - 임시 비밀번호: 헌장 위반.
  - 관리자가 로그인 링크 발급: 링크만 있으면 누구나 로그인할 수 있어 기각.
  - 대안 없음: 사내 메일 서버가 막으면 플랫폼 전체를 쓸 수 없어 기각.
