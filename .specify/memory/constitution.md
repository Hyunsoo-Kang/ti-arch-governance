# TI Architecture Governance Platform Constitution

TI 전사 아키텍처 거버넌스 5개 영역 — Architecture Principles, Architecture Baseline,
Architecture Decision Records(ADR), Architecture Review, Architecture Compliance — 를
하나의 웹 플랫폼으로 운영하기 위한 **개발 헌장**이다. 본 헌장은 "플랫폼을 어떻게 만드는가"를
규정하며, 플랫폼이 관리하는 전사 아키텍처 원칙(콘텐츠)과는 구분된다.

사용자: TI팀(AA·TA·DA·공통개발) 및 사업부문(금융·항공·물류·모빌리티)의 영업·수행팀.

## Core Principles

### I. 거버넌스 추적성과 불변 이력

- 원칙 ↔ 기준선 ↔ ADR ↔ 리뷰 ↔ 컴플라이언스 항목 간 관계는 MUST 명시적 링크(참조 키)로
  저장하며, 어느 산출물에서든 연결된 상·하위 산출물을 양방향으로 조회할 수 있어야 한다.
- 모든 생성·수정·상태전이·승인·삭제는 MUST 감사 이력(행위자, 시각, 대상, 변경 전/후)을 남긴다.
  감사 이력은 추가만 가능(append-only)하며 애플리케이션에서 수정·삭제할 수 없다.
- 승인(Approved/Accepted) 상태의 문서는 MUST 불변이다. 변경은 새 버전 생성으로만 하며,
  이전 버전은 영구 조회 가능하고 대체 관계(supersedes)를 기록한다.
- 물리 삭제는 금지(MUST NOT)하며, 폐기는 상태(Deprecated/Retired/Withdrawn)로 표현한다.

근거: 거버넌스의 가치는 "왜 이 결정이 내려졌고 무엇에 근거하는가"를 사후에 증명하는 데 있다.

### II. 보안과 접근 통제

- 인증은 MUST 회사 Google Workspace 계정 SSO(OAuth 2.0/OIDC)만 사용한다. ID 토큰의 서명,
  `aud`, `exp`와 회사 도메인(`hd` 클레임)을 서버에서 검증하며, 그 외 계정은 거부한다.
- 플랫폼은 MUST NOT 비밀번호 등 자체 자격 증명을 저장한다.
- 인가는 MUST 서버 측 RBAC로 강제한다(UI 숨김은 보조 수단일 뿐). 최소 역할: 플랫폼 관리자,
  아키텍트(AA/TA/DA — 작성·검토·승인), 공통개발, 수행팀(제출·응답), 영업(조회).
- 데이터는 MUST 사업부문(금융·항공·물류·모빌리티) 단위로 구분되며, 기본은 최소 권한이다.
  부문 간 조회는 명시적으로 부여된 역할에만 허용한다. 전사 공통 산출물(원칙 등)은 예외로
  명시한다.
- 권한 변경, 로그인, 승인 행위는 MUST 감사 로그에 기록한다. 비밀값은 환경 변수로만 주입하고
  저장소에 커밋하지 않는다(MUST NOT).

근거: 부문별 고객·프로젝트 정보가 포함되므로 전사 공개는 곧 정보 유출이다.

### III. 계약 우선 API

- 모든 백엔드 API는 MUST OpenAPI 명세로 정의되고, 명세가 구현과 함께 버전 관리된다.
  명세는 `@nestjs/swagger` 데코레이터에서 생성하며, CI에서 명세 diff를 검토한다.
- API 문서는 MUST Scalar(`@scalar/nestjs-api-reference`)로 제공한다. Swagger UI는 사용하지
  않으며, Production 문서 접근은 인증된 사용자로 제한한다.
- 모든 입력은 MUST DTO + `class-validator`로 검증하며, 알 수 없는 필드는 거부(whitelist)한다.
- 에러 응답은 MUST 단일 포맷(RFC 9457 Problem Details: `type`, `title`, `status`, `detail`,
  `traceId`)을 따른다. 내부 스택·SQL은 노출하지 않는다.
- 프론트엔드는 SHOULD OpenAPI에서 생성한 타입/클라이언트를 사용한다. 호환성을 깨는 API 변경은
  MUST 버전 경로 또는 사전 공지로 관리한다.

근거: 계약이 먼저 고정돼야 프론트/백엔드와 향후 외부 연동이 병렬로 안전하게 진행된다.

### IV. 테스트 규율

- 도메인 로직(상태 머신, 권한 판정, 버전/불변 규칙, 컴플라이언스 점수 계산)은 MUST 단위
  테스트로 검증한다.
- 모든 API 엔드포인트는 MUST 실제 PostgreSQL에 대한 통합 테스트(인가 실패 케이스 포함)를 갖는다.
- 핵심 워크플로 — ADR 상태전이(Proposed → Accepted/Rejected → Superseded/Deprecated),
  아키텍처 리뷰 제출·검토·승인, 컴플라이언스 체크리스트 응답·평가 — 는 MUST E2E 테스트로
  검증한다.
- 버그 수정은 MUST 재현 테스트를 먼저 추가한다. 테스트가 실패하는 변경은 병합하지 않는다.

근거: 승인·상태전이 오류는 거버넌스 기록의 신뢰를 무너뜨리므로 자동 검증이 필수다.

### V. 단순성, 자기설명적 코드, 서버리스 적합성

- 아키텍처는 MUST 모듈형 모놀리스로 한다. NestJS 모듈 = 거버넌스 영역(principles, baseline,
  adr, review, compliance) + 공통(auth, audit, users, attachments). 모듈 간 참조는 공개
  서비스 인터페이스로만 하며 다른 모듈의 리포지토리에 직접 접근하지 않는다.
- 코드는 MUST 이름·타입·작은 함수·테스트로 의도를 드러낸다. 주석은 최소화하며, 코드로 표현할 수
  없는 "왜"(외부 제약, 비직관적 결정의 근거)에 한해서만 작성한다. 코드가 무엇을 하는지 반복하는
  주석, 주석 처리된 코드, 변경 이력 주석은 금지(MUST NOT)한다.
- 배포 대상(MVP: Vercel)의 제약을 MUST 준수한다: 상태 비저장 요청 처리, 장기 실행 프로세스·
  상주 워커·인메모리 세션 금지, 콜드스타트를 고려한 경량 초기화, 서버리스 친화 DB 커넥션
  (풀러/서버리스 드라이버).
- 비동기·예약 작업이 필요하면 SHOULD 플랫폼 관리형 기능(Vercel Cron 등)을 사용하며, 별도
  인프라 도입은 계획 문서에 근거를 기록한다.
- YAGNI: 현재 spec에 없는 일반화·추상화·마이크로서비스 분리는 MUST NOT 선제 도입한다.
  복잡도 추가는 plan의 Complexity Tracking에 정당화한다.

근거: 소규모 팀이 5개 영역을 빠르게 제공하려면 운영·유지보수 부담이 가장 낮은 구조가 필요하며,
주석은 코드와 쉽게 어긋나 오히려 오해를 낳는다.

### VI. 한국어 우선 사용성과 접근성

- UI 문구·안내·오류 메시지는 MUST 한국어를 기본으로 하며, 문자열은 i18n 리소스로 분리해
  향후 다국어를 막지 않는다. 날짜·시간은 KST로 표시하고 저장은 UTC로 한다.
- 화면은 MUST WCAG 2.1 AA 기본 요건(키보드 조작, 명도 대비, 레이블, 포커스 표시)을 충족한다.
- 비(非)아키텍트 사용자(영업·수행팀)가 교육 없이 체크리스트 응답·리뷰 요청을 완료할 수
  있도록 SHOULD 단계 안내와 상태 표시를 제공한다.

근거: 전사 확산의 성패는 아키텍트가 아닌 사용자의 참여 장벽에 달려 있다.

### VII. AI 활용 준비성

향후 축적된 거버넌스 데이터를 근거로 아키텍처를 추천·검증하는 AI 기능(예: RFP 업로드 →
관련 원칙·기준선·과거 ADR·리뷰 결과에 근거한 아키텍처 추천 및 적합성 검증)을 도입한다.
AI 기능 자체는 MVP 범위 밖이지만, 다음은 MVP부터 MUST 지켜야 한다.

- 데이터 모델은 MUST 기계가 해석 가능해야 한다: 자유 텍스트만이 아닌 구조화 필드, 공통
  분류체계(사업부문, 아키텍처 영역 AA/TA/DA, 기술 카테고리, 태그), 산출물 간 근거 링크,
  출처·작성자·승인 상태·유효 버전을 보존한다.
- 모든 산출물은 MUST 안정적인 식별자와 버전으로 인용 가능해야 한다(AI 응답의 근거 표시에 사용).

AI 기능 도입 시 적용 규칙:

- AI 제공자는 Gemini와 Claude를 지원하며, MUST 제공자 추상화 계층 뒤에 둔다. 모델 ID·키는
  설정으로 주입하고 코드에 하드코딩하지 않는다.
- 통합은 MUST TypeScript 타입 안전 SDK(예: Vercel AI SDK)와 스키마(zod) 기반 구조화 출력을
  사용하며, 스키마 검증에 실패한 응답은 사용하지 않는다.
- AI 결과는 MUST 권고(recommendation)로만 취급한다. 근거로 사용한 산출물 인용을 함께 제시하고,
  공식 거버넌스 기록(ADR·리뷰 결과 등)에 반영하려면 권한 있는 사람의 승인을 거친다.
- 외부 AI 제공자로 보내는 데이터는 MUST 사업부문 RBAC와 데이터 전송 정책(기밀 등급, 제공자의
  학습 미사용 조건)을 따른다. AI 호출과 사용된 근거·결과는 감사 로그에 기록한다.
- Vercel 함수 실행 시간 제한을 고려해 MUST 스트리밍 응답 또는 단계 분할 처리로 설계한다.

근거: AI 추천의 품질은 축적된 데이터의 구조와 근거 연결성에 좌우되며, 나중에 데이터를 재정비하는
비용은 처음부터 구조화하는 비용보다 훨씬 크다.

## 기술·배포 제약

- 언어: TypeScript `strict: true` (백엔드·프론트엔드 공통). `any`는 금지하며, 불가피한 경우
  `unknown`과 타입 가드로 좁힌다.
- 백엔드: NestJS. 프론트엔드: Next.js(React). DB: PostgreSQL(Vercel 호환 관리형, 예: Neon).
  ORM: Prisma — 스키마 변경은 MUST 마이그레이션 파일로만 수행한다.
- API 문서: `@nestjs/swagger`(명세 생성) + Scalar(`@scalar/nestjs-api-reference`, 문서 UI).
- 인증: Google Workspace OIDC. 세션은 서버 검증 가능한 서명 토큰(HttpOnly·Secure 쿠키)으로 한다.
- 배포: MVP는 Vercel. 환경은 최소 Preview / Production 분리, 환경별 별도 DB와 비밀값.
- 첨부 파일(컴플라이언스 증빙, 향후 RFP 등)은 SHOULD 관리형 객체 스토리지(예: Vercel Blob)에
  저장하고 DB에는 메타데이터만 둔다. 파일 접근도 RBAC를 따른다.
- 컴플라이언스는 체크리스트 기반(원칙·기준선 항목에 대한 응답, 증빙 첨부, 평가)이다.
  코드 저장소·인프라 자동 스캔은 범위 밖이다.
- AI(향후): Gemini, Claude / 타입 안전 AI SDK + zod 구조화 출력 (원칙 VII).
- 관측성: 구조화 로그(JSON)와 요청별 `traceId`를 남긴다. 개인정보·토큰은 로그에 남기지 않는다.

## 개발 워크플로와 품질 게이트

- 모든 기능은 SpecKit 흐름(specify → clarify → plan → tasks → implement)을 따르며, 하나의
  feature = 하나의 브랜치(`NNN-slug`)로 작업한다.
- 커밋 메시지는 MUST `feat` / `fix` / `chore` / `docs` 타입 접두사를 쓰고 한 줄로 간결하게
  작성한다(예: `feat: ADR 상태 전이 추가`). AI 작성 표기(`Co-Authored-By`, "Generated with" 등)는
  금지(MUST NOT)한다.
- feature 브랜치는 MUST `main` 위로 rebase한 뒤 merge한다(fast-forward, merge 커밋 없음).
  `main`은 선형 이력을 유지한다.
- 병합 전 MUST 통과: 타입 체크, 린트(ESLint)·포맷(Prettier), 단위·통합 테스트, 핵심 E2E,
  OpenAPI 명세 diff 검토, Prisma 마이그레이션 검증.
- 모든 PR은 MUST 1인 이상 리뷰를 받으며, 리뷰어는 본 헌장 원칙 준수(불필요한 주석 포함)를
  확인한다.
- 플랫폼 자체의 주요 기술 결정은 플랫폼 내 ADR(또는 `docs/adr/`)로 기록한다 — 자기 자신에게
  거버넌스를 적용한다(dogfooding).

## Governance

- 본 헌장은 다른 개발 관행보다 우선한다. 헌장과 충돌하는 plan·코드는 헌장 개정 없이는
  승인될 수 없다.
- 개정 절차: 개정안(변경 사유·영향·마이그레이션 계획)을 PR로 제출 → TI 아키텍트 1인 이상
  승인 → 영향 보고는 PR 본문에 작성하며 헌장 문서에는 주석으로 남기지 않는다.
- 버전 정책(SemVer): MAJOR — 원칙 삭제·재정의 등 하위 호환 불가 변경, MINOR — 원칙·섹션 추가
  또는 지침의 실질적 확장, PATCH — 문구 명확화·오탈자 수정.
- 준수 검토: 각 `/speckit-plan`의 Constitution Check 게이트에서 원칙 위반 여부를 점검하고,
  위반이 불가피하면 Complexity Tracking에 정당화한다. 분기 1회 헌장 적합성을 재검토한다.

**Version**: 1.1.0 | **Ratified**: 2026-11-18 | **Last Amended**: 2026-11-18
