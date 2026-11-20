# Quickstart: 공통 기반 검증

구현이 끝난 뒤 이 기능이 동작하는지 확인하는 절차다. API 상세는 [contracts/openapi.yaml](contracts/openapi.yaml),
데이터 규칙은 [data-model.md](data-model.md)를 본다.

## 준비

- Node.js 22 LTS, pnpm(`corepack enable pnpm`), Docker(통합 테스트의 Testcontainers용)
- `apps/api/.env.local`
  - `DATABASE_URL`(앱 역할), `MIGRATION_DATABASE_URL`(소유자 역할)
  - `ALLOWED_EMAIL_DOMAINS`: 회사 도메인
  - `BOOTSTRAP_ADMIN_EMAILS`: 본인 회사 이메일
  - `AUTH_CODE_PEPPER`: 32바이트 이상 랜덤
  - 메일·문자: 운영과 같게 쓰려면 `MAIL_DRIVER=smtp`(`SMTP_*`, `MAIL_FROM`, ADR-0015)와 `SMS_DRIVER=bypass`(ADR-0016).
    보내지 않고 DB에만 남기려면 둘 다 `capture`
  - `PII_ENCRYPTION_KEY`: 32바이트 이상 랜덤(휴대폰 번호 암호화)
- `apps/web/.env.local`
  - `API_ORIGIN=http://localhost:4000`

```bash
pnpm install
docker compose up -d db
pnpm --filter api prisma migrate dev
pnpm --filter api prisma db seed
pnpm dev
```

`capture`이면 메일·문자를 보내지 않고 DB에 남긴다. E2E는 `.env.local`과 관계없이 API를 `capture`로 따로 띄우므로
로컬 `pnpm dev`(4000번 포트)를 끄고 실행한다. 받은 코드는 `pnpm --filter api mail:last <이메일>`,
`pnpm --filter api sms:last <휴대폰>`으로 본다.

## 자동 검증

```bash
pnpm typecheck && pnpm lint
pnpm test
pnpm test:int
pnpm test:e2e
pnpm --filter api openapi:check
```

- `pnpm test`: 도메인 단위 테스트(권한 정책, 상태·버전 규칙, ID 형식, 코드 만료·시도 횟수)
- `pnpm test:int`: 실제 PostgreSQL 대상. 인가 실패 케이스와 감사 테이블 UPDATE·DELETE 거부를 포함한다
- `pnpm test:e2e`: Playwright + axe. 시나리오 1~5를 다룬다
- `openapi:check`: 생성된 `openapi.json`과 커밋된 파일의 diff를 확인한다

## 수동 시나리오

| # | 절차 | 기대 결과 | 근거 |
| --- | --- | --- | --- |
| 1 | `http://localhost:3000` → 가입. 외부 도메인 이메일 입력 | 코드 미발송, "회사 이메일로만 가입할 수 있습니다", 감사 기록 | US1-2 |
| 2 | 회사 이메일로 가입, 받은 코드 입력 | "역할 미지정"으로 로그인, 전사 공통 승인 산출물만 보임, 관리자 알림 생성 | US1-1, US2-1 |
| 3 | 같은 코드 다시 입력, 틀린 코드 5회, 11분 뒤 입력 | 모두 거부, 새 코드 요청 안내 | US1-4·5 |
| 3a | A 브라우저에서 코드 요청 후, B 브라우저에서 같은 이메일로 코드 요청과 틀린 코드 5회 입력 | A의 코드는 그대로 유효하고 A에서 로그인됨 | FR-002d |
| 3b | 코드 요청 후 메일을 못 받은 상황에서 관리자가 비상 코드 발급 | 같은 브라우저에서 비상 코드로 로그인, 다른 브라우저에서는 거부, 감사 기록 | FR-002e |
| 4 | 1분 안에 코드 재요청, 1시간에 6번째 요청 | 429와 남은 시간 안내 | FR-002a |
| 5 | 관리자로 2번 사용자에게 금융 TA 부여 | 사용자의 다음 화면 이동부터 금융 데이터 보임, 감사 이력에 전/후 | US2-2, SC-003 |
| 6 | 마지막 관리자 역할 회수 시도 | "최소 1명의 관리자가 필요합니다" | US2-5 |
| 7 | 금융 사용자로 항공 산출물 주소 직접 입력 | 404, 내용 미노출 | US1-7 |
| 8 | 부문을 금융 → 물류로 변경 | 금융의 본인 작성 문서만 읽기 전용, 다른 금융 문서는 안 보임 | US2-3 |
| 9 | seed의 `PRN-AA-0001@v1`(승인)을 참조하는 시험 ADR이 있을 때 PRN v2 승인 | ADR 참조는 v1 유지, "재검토 필요" 표시, 상태는 승인 그대로, 담당자 할 일·알림 | US3-4, SC-005 |
| 10 | 승인 버전 본문 수정 시도 | v2 초안 생성, v1 변경 없음 | US3-2 |
| 11 | 두 탭에서 같은 초안 저장 | 나중 저장 409, 충돌 안내 | FR-025 |
| 12 | ⌘K로 `PRN` 입력 | 볼 수 있는 산출물만 1초 안에 표시 | US5-1, SC-007 |
| 13 | 테마를 다크로 바꾸고 로그아웃 후 재로그인 | 첫 화면부터 다크, 깜빡임 없음 | US5-3 |
| 13a | 로그인 후 탭을 열어 둔 채 2시간 조작하지 않음 | 알림 자동 갱신이 있어도 다음 조작에서 로그인 화면으로 | FR-003 |
| 14 | 감사자로 "최근 7일 · 권한 변경" 필터 | 5·6번 행위 표시, 수정·삭제 수단 없음 | US4 |
| 15 | 관리자가 2번 사용자 비활성화 | 그 사용자의 열린 탭이 다음 요청에서 로그인 화면으로 | FR-003 |

9~11번은 영역 화면이 아직 없으므로 seed 데이터와 통합 테스트(`artifacts.int.spec.ts`)로 확인한다.

## 배포 전 확인

- `SMS_DRIVER=twilio`, `MAIL_DRIVER=twilio`로 실제 국내 휴대폰과 회사 메일함에 10회씩 보내 도착 시간과 스팸 분류를 확인한다(SC-001).
- Twilio 계정이 체험 계정이 아닌지(체험 계정은 인증한 번호로만 발송), 발신 번호나 메시징 서비스가 있는지 확인한다.
- Vercel이 Pro 요금제이고 api 함수 리전이 DB와 같은 싱가포르인지 확인한다.
- 외부 서비스(Vercel, Neon, Twilio)에 데이터를 두는 것에 대한 사내 보안 승인을 확인한다.
- 운영자 비상 코드 발급 스크립트(`pnpm --filter api auth:issue-code <이메일>`)가 Production DB 권한자만 실행할 수 있는지 확인한다.
- Vercel Preview에서 `MAIL_DRIVER=capture`가 Production 환경 변수에 없는지 확인한다.
- Production Scalar 문서(`/api/docs`)가 로그인 없이는 열리지 않는지 확인한다(ADR-0003).
