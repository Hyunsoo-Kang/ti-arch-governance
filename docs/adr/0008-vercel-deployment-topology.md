# ADR-0008: Vercel 배포 구성과 외부 서비스

- 상태: Accepted
- 날짜: 2026-11-19

## 맥락

ADR-0001은 Vercel 프로젝트 구성을 첫 feature plan에서 정하기로 했다. 공통 기반(001)은 세션 쿠키, DB 연결,
인증 코드 메일 발송을 처음 다룬다. 헌장은 서버리스 제약과 Preview·Production 분리를 요구한다.

## 결정

- Vercel 프로젝트를 2개 둔다.
  - `apps/web`: Next.js
  - `apps/api`: NestJS. Vercel의 NestJS 지원으로 배포한다.
- 브라우저는 web 도메인만 호출한다. Next.js `rewrites`로 `/api/*`를 api 프로젝트로 넘겨 쿠키를 같은 출처로 유지한다.
- DB는 Neon PostgreSQL(Vercel Marketplace)을 쓴다.
  - Prisma는 `@prisma/adapter-pg`로 풀링 엔드포인트에 연결한다.
  - Preview 배포는 Neon 브랜치 DB를 쓴다.
- 메일은 `MailSender` 포트 뒤에 Resend 어댑터를 둔다.
  - 발신 도메인은 SPF·DKIM을 설정한 회사 하위 도메인이다.
  - 개발·E2E는 DB에 기록하는 `capture` 어댑터를 쓰고, Production에서는 켜지지 않는다.
- 비밀값은 Vercel 환경 변수로만 넣고, Preview와 Production 값을 분리한다.

## 결과

- CORS와 크로스 사이트 쿠키 설정이 필요 없다.
- rewrite를 한 번 거치므로 API 호출에 지연이 조금 더해진다.
- 사내 메일 서버가 외부 발신을 막으면 SMTP 릴레이 어댑터를 같은 포트로 추가해야 한다.
- Vercel Hobby 요금제의 Cron은 하루 1회다. 분 단위 작업이 필요한 영역은 Pro 요금제가 필요하다.

## 검토한 대안

- 단일 프로젝트(Next.js Route Handler 안에 NestJS 탑재): 빌드가 얽히고 부트스트랩을 직접 관리해야 해 기각.
- api 별도 도메인 직접 호출: CORS와 `SameSite=None` 쿠키가 필요해 기각.
- `@prisma/adapter-neon`: 테스트(Testcontainers)와 드라이버가 달라져 기각.
- AWS SES: GCP와 같은 사내 클라우드 승인 문제가 있어 기각.
