# TI Architecture Governance Platform Constitution

TI 전사 아키텍처 거버넌스 5개 영역(Principles, Baseline, ADR, Review, Compliance)을 하나의 웹
플랫폼으로 운영하기 위한 **개발 헌장**이다. "플랫폼을 어떻게 만드는가"를 규정하며, 플랫폼이 관리하는
전사 아키텍처 원칙(콘텐츠)과는 구분된다. 기술 선택의 세부 내용은 `docs/adr/`에 기록한다.

사용자: TI팀(AA·TA·DA·공통개발) 및 사업부문(금융·항공·물류·모빌리티)의 영업·수행팀.

규범 표기(RFC 2119): `(MUST)` 필수, `(MUST NOT)` 금지, `(SHOULD)` 특별한 사유가 없으면 따름.

## Core Principles

### I. 거버넌스 추적성과 불변 이력

- 원칙·기준선·ADR·리뷰·컴플라이언스 간 관계는 명시적 링크로 저장하고 양방향으로 조회할 수 있게
  한다(MUST).
- 모든 생성·수정·상태 전이·승인·폐기는 감사 이력(행위자, 시각, 대상, 변경 전/후)으로 남기며, 감사
  이력은 수정하거나 삭제할 수 없다(MUST NOT).
- 승인된 문서는 수정할 수 없고, 본문 변경은 오탈자라도 새 버전으로 한다(MUST). 태그·분류·링크 같은
  메타데이터는 버전 없이 바꿀 수 있으나 감사 이력은 남긴다(MUST).
- 참조는 특정 버전을 고정해서 가리킨다(MUST). 상위가 개정되면 하위를 자동 갱신하지 않고
  "재검토 필요"로 표시한다(MUST).
- 폐기·대체된 산출물은 새로 참조할 수 없으며, 기존 참조를 정리하기 전에는 승인할 수 없다(MUST NOT).
- 데이터는 물리적으로 삭제하지 않고 상태(Deprecated/Retired/Withdrawn)로 폐기한다(MUST NOT).

### II. 보안과 접근 통제

- 인증의 목표 방식은 회사 Google Workspace OIDC이며, 토큰 서명·`aud`·`exp`·회사 도메인(`hd`)을 서버에서
  검증한다(MUST). 사내 GCP 승인 전까지는 가입 때 회사 이메일 소유를 확인하고 휴대폰 문자 일회용 코드로
  로그인하는 방식을 임시로 쓴다(ADR-0007, ADR-0013). 문자를 보낼 수 없는 동안에는 로그인 코드도 회사 이메일로
  보낸다(ADR-0016).
- 어떤 방식이든 회사 이메일 도메인 계정만 허용하고, 비밀번호 등 자체 자격 증명은 저장하지 않는다(MUST NOT).
  예외: 메일함이 없는 공용 운영 관리자 계정은 환경 변수의 고정 코드로 로그인할 수 있다(ADR-0017). 개인 계정에는
  쓰지 않는다(MUST NOT).
- 인증은 교체 가능한 구조로 만들고, 방식이 바뀌어도 같은 회사 이메일의 기존 계정과 권한을 그대로 잇는다(MUST).
- 인가는 서버 측 RBAC로 강제한다(MUST). 최소 역할은 관리자, 아키텍트(AA/TA/DA), 공통개발, 수행팀,
  영업이다. UI 숨김은 권한 통제가 아니다.
- 데이터는 사업부문 단위로 격리하고 최소 권한을 기본으로 한다(MUST). 전사 공통 산출물은 예외로 명시한다.
- 로그인, 권한 변경, 승인, 외부 반출(PDF·Excel)은 감사 로그에 남기고, 반출물에는 반출자·시각을
  워터마크로 표시한다(MUST).
- 휴대폰 번호 같은 개인정보는 암호화해 저장하고, 화면·로그·감사 이력에는 가린 값만 남긴다(MUST).
- 비밀값은 환경 변수로만 주입하며 저장소에 커밋하지 않는다(MUST NOT).

### III. 계약 우선 API

- 모든 API는 OpenAPI 명세로 정의하고 CI에서 명세 diff를 검토한다(MUST). 문서 UI는 Scalar를 쓴다.
- 모든 입력은 DTO로 검증하고 정의되지 않은 필드는 거부한다(MUST).
- 에러 응답은 RFC 9457 Problem Details로 통일하고, 내부 스택·SQL은 노출하지 않는다(MUST NOT).
- 프론트엔드는 명세에서 생성한 타입만 사용하며 API 타입을 손으로 작성하지 않는다(MUST NOT).

### IV. 테스트 규율

- 도메인 로직(상태 머신, 권한 판정, 버전 규칙, 점수 계산)은 단위 테스트로 검증한다(MUST).
- 모든 API는 실제 PostgreSQL 대상 통합 테스트를 갖추고 인가 실패 케이스를 포함한다(MUST).
- 핵심 워크플로(ADR 상태 전이, 리뷰 승인, 컴플라이언스 평가)는 E2E로 검증한다(MUST).
- 버그 수정은 재현 테스트를 먼저 추가한다(MUST).

### V. 단순성과 자기설명적 코드

- 현재 spec에 없는 일반화·추상화·서비스 분리는 미리 도입하지 않는다(MUST NOT). 복잡도를 더하려면
  plan의 Complexity Tracking에 근거를 남긴다(MUST).
- 코드는 이름·타입·작은 함수·테스트로 의도를 드러낸다(MUST). 주석은 코드로 표현할 수 없는 "왜"에만
  쓰고, 하는 일을 반복하는 주석·주석 처리한 코드·변경 이력 주석은 쓰지 않는다(MUST NOT).
- TypeScript `strict`를 쓰고 `any`는 쓰지 않는다(MUST NOT).

### VI. 한국어 우선 사용성과 접근성

- UI는 한국어를 기본으로 하고 문자열은 i18n 리소스로 분리한다(MUST). 표시는 KST, 저장은 UTC로 한다.
- 화면은 WCAG 2.1 AA 기본 요건을 충족한다(MUST).
- 아키텍트가 아닌 사용자도 교육 없이 주요 작업을 마칠 수 있게 단계 안내를 제공한다(SHOULD).

### VII. AI 활용 준비성

향후 거버넌스 데이터를 근거로 아키텍처를 추천·검증하는 AI 기능(예: RFP 기반 추천)을 도입한다.
AI 기능은 MVP 범위 밖이지만, 데이터 준비는 MVP부터 한다.

- 데이터는 구조화 필드, 공통 분류체계(사업부문, AA/TA/DA, 기술 카테고리, 태그), 근거 링크, 출처를
  갖추고, 모든 산출물은 안정적인 ID와 버전으로 인용할 수 있게 한다(MUST).
- AI 제공자(Gemini, Claude)는 추상화 계층 뒤에 두고, 타입 안전 SDK와 스키마 검증 구조화 출력을
  쓴다(MUST).
- AI 결과는 근거 인용을 포함한 권고로만 취급하며, 공식 기록 반영은 사람이 승인한다(MUST).
- 외부 AI로 보내는 데이터는 사업부문 RBAC와 전송 정책을 따르고, 호출 내역을 감사 로그에 남긴다(MUST).

## 기술·배포 제약

- 스택: NestJS(백엔드), Next.js App Router(프론트엔드), PostgreSQL + Prisma, pnpm 모노레포.
  세부 선택은 ADR 0001~0005를 따른다.
- 배포: MVP는 Vercel이며 Preview·Production 환경과 DB·비밀값을 분리한다(MUST).
- 서버리스 제약(MUST): 상태 없는 요청 처리, 상주 워커·인메모리 세션 금지, 서버리스용 DB 연결
  (풀링 엔드포인트 또는 드라이버 어댑터).
- 파일은 클라이언트에서 객체 스토리지로 직접 업로드하고, 서버는 권한 확인·토큰 발급·메타데이터만
  처리한다(MUST). 함수 요청 본문 제한(4.5MB) 때문이다.
- 동시 수정 가능한 엔터티는 낙관적 락(`version`)을 적용하고 충돌 시 409로 거부한다(MUST).
- 스키마 변경은 Prisma 마이그레이션으로만 한다(MUST).
- 컴플라이언스는 체크리스트 기반이며, 코드·인프라 자동 스캔은 범위 밖이다.
- 구조화 로그와 요청별 `traceId`를 남기고, 개인정보·토큰은 로그에 남기지 않는다(MUST NOT).

## 설계 방법론

아래 적용 수준까지만 적용하며(MUST), 확장하려면 Complexity Tracking에 근거를 남긴다. 세부는 ADR 0004·0027.

| 구분 | 채택 방법론 | 적용 수준 |
| --- | --- | --- |
| 전체 구조 | Modular Monolith | 거버넌스 영역 1개 = NestJS 모듈 1개 = Bounded Context 1개 |
| 내부 설계 | Clean Architecture | domain / application / infrastructure / presentation, 의존성은 안쪽으로만 |
| 도메인 설계 | DDD(전술적) | Aggregate 안에 상태 전이와 불변 규칙을 둔다 |
| 계층 간 통신 | Dependency Injection | NestJS DI, application은 포트에 의존 |
| 외부 연계 | Hexagonal | DB·인증·메일·스토리지·AI는 어댑터로만 접근 |
| 조회/명령 | CQRS(경량) | Command/Query 핸들러 분리, 같은 DB 사용, Event Sourcing 없음 |
| 비동기 | EDA(경량) | 같은 트랜잭션의 프로세스 내 도메인 이벤트 + 시간 기반 작업은 Vercel Cron, Outbox·메시지 브로커 없음(ADR-0027) |
| 프론트엔드 | Feature-based | app → features → shared 단방향, feature 간 직접 import 금지 |
| 코드 품질 | SOLID | PR 리뷰 체크 항목 |

- `domain` 계층은 프레임워크(NestJS, Prisma)를 import하지 않는다(MUST NOT).
- 모듈 경계와 의존 방향은 린트로 자동 검사한다(SHOULD).

## 개발 워크플로와 품질 게이트

- 기능은 SpecKit 흐름(specify → clarify → plan → tasks → implement)을 따르고, feature 1개를
  브랜치 1개(`NNN-slug`)에서 작업한다(MUST).
- 커밋은 `feat` / `fix` / `chore` / `docs` 접두사로 한 줄로 쓰며, AI 작성 표기는 넣지 않는다(MUST NOT).
- feature 브랜치는 `main` 위로 rebase한 뒤 fast-forward로 merge하고, `main`은 선형 이력을
  유지한다(MUST).
- 병합 전 타입 체크, 린트·포맷, 단위·통합·E2E 테스트, 명세 diff, 마이그레이션 검증을 통과한다(MUST).
- 모든 PR은 1인 이상 리뷰를 받는다(MUST).
- 플랫폼의 주요 기술 결정은 `docs/adr/`에 ADR로 기록한다(MUST).

## Governance

- 본 헌장은 다른 개발 관행보다 우선하며, 충돌하는 plan과 코드는 헌장 개정 없이 승인하지 않는다
  (MUST NOT).
- 개정은 PR로 제출하고 TI 아키텍트 1인 이상의 승인을 받는다. 영향 보고는 PR 본문에 쓴다.
- 버전(SemVer): MAJOR 원칙 삭제·재정의, MINOR 원칙·섹션 추가나 실질적 확장, PATCH 문구 정리.
- 각 `/speckit-plan`의 Constitution Check에서 준수 여부를 점검하고, 분기마다 헌장을 재검토한다.

**Version**: 1.6.0 | **Ratified**: 2026-11-18 | **Last Amended**: 2026-12-03
