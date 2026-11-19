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

## R2. 데이터베이스와 연결

- Decision: Neon PostgreSQL(Vercel Marketplace 연동), Prisma + `@prisma/adapter-pg`, 풀링 엔드포인트 연결.
  Preview 배포마다 Neon 브랜치를 만든다. → ADR-0008
- Rationale: 헌장의 "서버리스용 DB 연결"을 충족한다. 같은 `pg` 어댑터를 Testcontainers PostgreSQL에도 써서
  운영과 테스트의 연결 경로가 같다. Neon 브랜치로 Preview·Production DB가 분리된다.
- Alternatives:
  - `@prisma/adapter-neon`(HTTP/WebSocket): 테스트에서 다른 드라이버를 써야 해 기각.
  - Supabase: 인증·스토리지 등 쓰지 않을 기능이 많아 기각.

## R3. 인증 코드 메일 발송

- Decision: 메일 발송 포트 `MailSender` 뒤에 Resend 어댑터를 둔다. 개발·E2E에서는 발송 대신 DB에 기록하는
  `capture` 어댑터를 쓰며, Production에서는 켤 수 없다. 발신 도메인은 SPF·DKIM을 설정한 회사 하위 도메인으로
  한다. → ADR-0008
- Rationale: HTTP API라 서버리스에서 연결 관리가 필요 없고 Vercel과 연동이 쉽다. 사내 메일 서버가 외부 발신을
  막으면 SMTP 릴레이 어댑터를 같은 포트로 추가한다.
- Alternatives:
  - AWS SES: 계정·권한 준비가 추가로 필요해 기각(GCP와 같은 승인 문제).
  - 사내 SMTP 릴레이: Vercel에서 사내망 접근이 안 될 수 있어 1순위에서 제외, 필요 시 어댑터 추가.
- Risk: 회사 메일 서버의 스팸 분류. 배포 전 실제 회사 메일함으로 도착률을 확인한다(SC-001).

## R4. 인증 코드 저장과 검증

- Decision: 6자리 코드를 `crypto.randomInt`로 만들고, 서버 비밀값(`AUTH_CODE_PEPPER`)을 키로 한 HMAC-SHA256만
  저장한다. 비교는 상수 시간으로 한다. 발송 제한(1분 1회, 1시간 5회)과 시도 횟수(5회)는 인증 코드 테이블의 행으로
  판정한다.
- Rationale: 6자리는 경우의 수가 100만이라 일반 해시는 무차별 대입으로 되돌릴 수 있다. 비밀 키 HMAC은 DB가 유출돼도
  키 없이는 되돌릴 수 없다. 별도 Redis 없이 DB만으로 제한을 판정한다(헌장 V).
- Alternatives: bcrypt/argon2(짧은 수명 코드에 비해 과함), Redis 기반 rate limit(인프라 추가).
- 새 코드를 발급하면 같은 이메일·용도의 이전 미사용 코드는 무효로 한다.

## R5. 세션

- Decision: DB 세션. 로그인 성공 시 256비트 랜덤 토큰을 `HttpOnly; Secure; SameSite=Lax; Path=/` 쿠키로 주고,
  DB에는 토큰의 SHA-256만 저장한다. 요청마다 세션을 조회하고 마지막 활동 시각을 갱신하며(5분 단위로만 기록),
  8시간 무활동이면 만료한다. 비활성화·로그아웃은 세션 행을 폐기해 즉시 끊는다. → ADR-0009
- Rationale: 헌장의 "인메모리 세션 금지"와 FR-003의 "비활성화 시 즉시 끊김"을 함께 충족한다. JWT는 즉시 폐기가
  어렵다.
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
- 거부 응답은 존재 여부를 숨기기 위해 다른 부문 산출물에 404를 쓴다. 반복 거부는 감사 이력에 남긴다(FR-015).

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

- Decision: 상위 산출물의 새 버전 승인 트랜잭션 안에서 프로세스 내 이벤트 핸들러가 참조를 "재검토 필요"로 표시하고
  담당자 할 일과 앱 알림을 만든다. 001에서는 Outbox·Cron을 쓰지 않는다.
- Rationale: 알림이 앱 안에만 있으므로(가정) 트랜잭션 밖 작업이 없다. 즉시 반영되어 SC-005(1분 이내)를 넘게
  충족한다. Outbox는 메일·외부 연계 알림이 생기는 영역 spec에서 도입한다(헌장 V).
- Alternatives: Outbox + Vercel Cron(Hobby 요금제는 하루 1회라 1분 기준 불가, 지금은 필요 없음).

## R10. 전역 검색

- Decision: PostgreSQL `pg_trgm` GIN 인덱스로 산출물 ID·제목을 부분 일치 검색하고, R6의 부문 필터를 같은 쿼리에
  적용한다. 화면 이름은 프론트엔드의 정적 목록에서 권한으로 걸러 함께 보여 준다. 최대 20건.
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

- Decision: ADR-0006이 승인되면 `docs/design/js/motion-components.js`의 이식본을 React로 옮겨
  `apps/web/src/shared/ui/motion/`에 둔다. 001에서 쓰는 것은 사이드바 접기, 명령 팔레트(⌘K), 탭, 세그먼트,
  알림 목록이다.
- Rationale: 앱 셸(US5)이 이 컴포넌트들을 필요로 한다. 라이선스가 확인되지 않은 HTML 컴포넌트는 원본 코드를
  복사하지 않고 동작만 참고해 새로 구현한다.
- Open: ADR-0006 승인과 designbookmark 라이선스 확인. 승인 전에는 shadcn/ui 기본 컴포넌트로 같은 자리를 채운다.
