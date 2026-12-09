# TI 아키텍처 거버넌스 — 아키텍처 설계 문서

> 기준: 브랜치 `013-code-cleanup`, 커밋 `9f038cf`(2026-12-03). `apps/api`는 정리 완료 상태, `apps/web`은 정리 중이라 파일 단위
> 세부는 바뀔 수 있다(폴더 구조·의존 규칙은 그대로). 이 문서는 코드·헌장·ADR·spec에서 확인한 내용만 적고, 확인하지 못한 부분은
> **[확인 필요]**로 표시한다. 비밀값은 어디에도 적지 않는다.

## 문서 목록

팀 개발 절차는 [개발자 가이드](../guides/developer-guide/README.md)에서 확인할 수 있습니다.

| 문서 | 내용 |
| --- | --- |
| [01. 시스템 컨텍스트와 컨테이너](01-context-and-containers.md) | C4 L1·L2, 외부 시스템, 요청 경로, 인증·세션 흐름 |
| [02. 컴포넌트](02-components.md) | C4 L3: API 모듈 15개의 책임과 실제 import 의존, 계층·경계 규칙, 웹 구조 |
| [03. 데이터 모델](03-data-model.md) | 산출물 커널과 버전 모델, 영역별 엔터티(ER), 마이그레이션 0001~0032 |
| [04. 주요 흐름](04-flows.md) | 로그인, 작성→검토→승인, 리뷰 게이트, 컴플라이언스 회차, AI 권고, AI 채팅, 첨부 업로드, cron |
| [05. 횡단 관심사](05-cross-cutting.md) | 권한 모델, 감사, 개인정보, 외부 전송 통제, 오류, API 계약, 검색, i18n, 접근성·모션 |
| [06. 배포와 운영](06-deployment-operations.md) | 저장소 구조, CI, Vercel 프로젝트, 환경 변수 이름, 마이그레이션·운영 반영, 알려진 함정 |
| [07. ADR 색인](07-adr-index.md) | ADR 0001~0029 한 줄 요약과 현재 유효 여부 |

## 다이어그램 (Archify, 브라우저로 열기)

확대·검색·관계 추적·다크 모드·내보내기가 되는 단독 HTML입니다. 원본 명세는 같은 이름의 `.json`입니다.

| 다이어그램 | 종류 | 내용 |
| --- | --- | --- |
| [시스템 구성](diagrams/system-containers.html) | architecture | 브라우저 → 웹 → API와 Supabase·메일/SMS·AI 제공자·TypeSafe·Cron, Vercel·Supabase·외부 AI 경계 |
| [API 모듈 지도](diagrams/api-modules.html) | architecture | 거버넌스 산출물·공통 모듈 묶음과 실제 import 의존 방향 |
| [AI 권고 흐름](diagrams/ai-advice-sequence.html) | sequence | 접수 → 범위 추정·판정(자동 확정 0.9) → 조사 루프(30회·120초) → 인용 검증 → 뒷받침 판정 ∥ A2UI 배치 → 완료 |
| [산출물 버전 상태](diagrams/approval-lifecycle.html) | lifecycle | draft → in_review → approved → superseded/deprecated, rejected·withdraw 복귀 (재검토 필요는 상태가 아닌 표시) |
| [배포 파이프라인](diagrams/delivery-pipeline.html) | workflow | CI(빠른 검사 → 계약·통합) → 리뷰 → 운영 DB 마이그레이션 먼저 → main → Vercel 배포 → 운영 확인, 야간 E2E |

관련 원문: 헌장 [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md), ADR [`docs/adr/`](../adr/README.md),
기능 spec [`specs/001~012`](../../specs/).

## 1. 목적

TI 전사 아키텍처 거버넌스 5개 영역 — **원칙(Principles)·기준선(Baseline)·ADR·아키텍처 리뷰(Review)·컴플라이언스(Compliance)** — 을
하나의 웹 플랫폼에서 작성·검토·승인·추적한다. 영역 간 관계(원칙 → 기준선 → ADR → 리뷰 → 컴플라이언스)를 명시적 링크로 남기고,
상위 산출물이 바뀌면 하위에 "재검토 필요"를 전파한다. 그 위에 거버넌스 데이터를 근거로 답하는 **AI 권고·채팅**(007~011)과
프로젝트 단위 **허브**(012)를 둔다.

기능 spec 흐름:

| spec | 영역 |
| --- | --- |
| 001 | 공통 기반: 인증·세션·권한·산출물 커널·분류·감사·앱 셸 |
| 002 | 아키텍처 원칙 (`PRN-AA-0001` 형식) |
| 003 | 기술 기준선 (`BSL-TA-0001`), 공통 검토 모듈 분리 |
| 004 | ADR (`ADR-0001`), 수행팀 제안·검토자 요건 |
| 005 | 아키텍처 리뷰 게이트 (`REV-0001`), 단계 결재 |
| 006 | 컴플라이언스 평가 (`CMP-0001`), 회차·자가 점검·판정·시정 조치 |
| 007 | AI 아키텍처 권고(에이전트), 프로젝트 기준 데이터, 첨부 |
| 008 | 모든 화면의 AI 채팅(SSE) |
| 009 | 권고 결과 A2UI 화면 |
| 010 | 실행형 원칙 본문(`principle@2`) |
| 011 | 보정 판정(TypeSafe Jev) |
| 012 | 프로젝트 허브 |

## 2. 사용자와 역할

사용자는 TI팀(AA·TA·DA 아키텍트, 공통개발)과 사업부문(금융 `FIN`·항공 `AIR`·물류 `LOG`·모빌리티 `MOB`)의 영업·수행팀이다.
역할은 사업부문 단위로 부여된다(`role_assignment`: 역할 × 아키텍트 영역 × 부문). 정의: `apps/api/src/shared/authz/subject.ts`.

| 역할 | 코드 | 범위 | 주요 권한(요약) |
| --- | --- | --- | --- |
| 관리자 | `admin` | 전역 | 사용자·역할·분류 관리, 게이트·AI 설정, 모든 산출물 열람 |
| 감사자 | `auditor` | 전역 | 감사 이력·모든 산출물 열람(쓰기 없음) |
| 아키텍트 | `architect` + `AA`/`TA`/`DA` | 부문 | 5개 유형 작성, 같은 영역·부문 검토·승인 |
| 공통개발 | `common_dev` | 부문(+전사 공통) | 기준선·ADR 작성(제안) |
| 수행팀 | `delivery` | 부문 | 리뷰·컴플라이언스 작성(자가 점검), ADR 제안 |
| 영업 | `sales` | 부문 | 승인본 열람. 리뷰·평가는 진행 상태만 |

가입 직후에는 역할이 없어 전사 공통(`COMMON`) 승인 산출물만 읽는다. 상세 규칙은 [05. 횡단 관심사](05-cross-cutting.md#1-권한-모델).

## 3. 핵심 개념

### 산출물 커널

5개 영역의 문서는 모두 **산출물(artifact)** 하나로 표현되고, 영역 모듈은 그 위에 영역 테이블만 붙인다(`principle`, `baseline`, `adr`,
`review`, `compliance_assessment`가 `artifact.id`를 PK/FK로 공유).

- **안정 ID**: `PRN-AA-0001`, `BSL-TA-0003`, `ADR-0012`, `REV-0004`, `CMP-0007`. 원칙·기준선만 영역(AA/TA/DA)을 코드에 넣는다.
- **버전**: `artifact_version`(1..n). 버전마다 `status`(draft·in_review·approved·rejected·waived·superseded·deprecated), `title`, `summary`,
  `body`(JSON), **`body_schema`**(본문 형식 판, 예: `principle@1`·`principle@2`·`baseline@1`·`adr@1`·`rev@1`·`cmp@1`)를 가진다.
  `body_schema` 덕분에 같은 산출물 안에서 판이 다른 본문이 공존한다(010: 기존 `principle@1` 승인본은 그대로, 새 버전은 `@2`).
- **불변 기록**: 승인된 버전은 고치지 않는다. 오탈자도 새 버전(`revise`)으로 한다. 태그·분류·부문 같은 메타데이터는 버전 없이 바꾸되 감사에 남긴다.
  물리 삭제는 없고 `lifecycle = deprecated`나 버전 상태로 폐기한다.
- **인용**: 참조는 특정 버전을 고정한다. 인용 문자열은 `CODE@vN`(예: `BSL-TA-0003@v2`), 항목까지는 `BSL-TA-0003@v2 #4`,
  `REV-0004@v1 F-2`, `CMP-0007@v1 K-3` 같은 항목 키를 붙인다(`artifacts/domain/artifact-code.ts`).
- **참조와 재검토 전파**: `artifact_reference`(from 버전 → to 산출물 + 버전 번호, 관계 `grounds`·`applies`·`supersedes`·`relates`·`extends`·`evidence`).
  상위의 새 버전이 승인되면 같은 트랜잭션 안의 이벤트 핸들러가 하위 참조에 `needs_review`를 붙이고 담당자에게 할 일을 만든다.

### 검토와 결재

검토 요청·검토자·결정은 공통 모듈 `reviews`가 맡고(ADR-0020), 영역 모듈은 `ReviewProfile`로 차이점만 등록한다.

- 원칙·기준선·ADR: 지정 검토자 **전원 승인**. ADR은 검토자 요건(예: 어긋나는 기준선 쪽 아키텍트)을 더한다(ADR-0021).
- 리뷰·컴플라이언스: **단계(순차) 결재**. 단계마다 1명, 현재 단계만 결정(ADR-0022).

### AI는 권고만 한다

AI 결과는 근거 인용이 붙은 **권고**다. 인용·권한·기술 판정은 시스템이 결정적으로 검증하고, 공식 기록 반영은 사람이 확인한다(헌장 VII, ADR-0023).

## 4. 품질 목표 (헌장 원칙)

| # | 원칙 | 설계에 반영된 방식 |
| --- | --- | --- |
| I | 거버넌스 추적성과 불변 이력 | 산출물 커널(버전 고정 참조, 승인본 불변), 재검토 전파, `audit_entry` 추가 전용(DB 트리거 + `app_rw` 권한) |
| II | 보안과 접근 통제 | 회사 이메일 도메인만, 비밀번호 저장 없음, DB 세션, 서버 측 RBAC(`authorize`)·부문 격리, 개인정보 암호화·가림 |
| III | 계약 우선 API | `openapi.json` 커밋 + CI diff, DTO 화이트리스트 검증, RFC 9457 problem+json, 생성 클라이언트(`@tig/api-client`) |
| IV | 테스트 규율 | 도메인 단위(Vitest), 실제 PostgreSQL 통합(Testcontainers), Playwright E2E + axe |
| V | 단순성 | Modular Monolith, 경량 CQRS·EDA(프로세스 내 이벤트), 브로커·워커 없음 |
| VI | 한국어 우선·접근성 | `next-intl`(ko), KST 표시·UTC 저장, WCAG 2.1 AA, 상태는 색 + 아이콘 + 레이블 |
| VII | AI 활용 준비성 | 안정 ID·버전 인용, 제공자 추상화(`AdvisorModel`), 외부 전송 정책·감사 |

기술·배포 제약(헌장): Vercel 서버리스(상주 워커·인메모리 세션 금지), 서버리스용 DB 연결(풀러), 파일은 클라이언트 → 객체 스토리지 직접 업로드,
동시 수정 엔터티는 낙관적 락(`version`) + 409, 스키마 변경은 Prisma 마이그레이션으로만.
