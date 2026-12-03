# 07. ADR 색인

[← 목차](README.md)

원문과 상태 표: [`docs/adr/README.md`](../adr/README.md). 결정을 바꿀 때는 기존 ADR을 고치지 않고 새 ADR로 대체한다.
"현재 유효" 열은 이후 ADR이 일부를 대체했는지와 코드에서 확인한 차이를 적은 것이다.

| ADR | 제목 | 한 줄 요약 | 현재 유효 |
| --- | --- | --- | --- |
| [0001](../adr/0001-monorepo-structure.md) | pnpm 모노레포 구조 | `apps/api`·`apps/web`·`packages/api-client`·`packages/config`를 한 저장소에 두어 계약 변경을 한 PR로 검토 | 유효 |
| [0002](../adr/0002-frontend-stack.md) | 프론트엔드 스택 | Next.js App Router + shadcn/Radix + Tailwind + TanStack Query + RHF/zod + next-intl, `app → features → shared` | 유효 |
| [0003](../adr/0003-api-contract-and-client.md) | API 계약과 클라이언트 생성 | `@nestjs/swagger` → 커밋된 `openapi.json` → openapi-typescript/openapi-fetch, Scalar, RFC 9457, 화이트리스트 검증 | 유효(명세 생성 방식은 0014가 보완) |
| [0004](../adr/0004-backend-architecture.md) | 백엔드 아키텍처 | Modular Monolith, Clean/Hexagonal 4계층, 경량 CQRS·EDA, eslint-plugin-boundaries | 부분 유효: 비동기(Outbox)는 0027이 대체. 모듈 이름은 실제로 `decisions`·`gate-reviews` 등 |
| [0005](../adr/0005-testing-tools.md) | 테스트 도구 | Vitest, Testcontainers(PostgreSQL), Playwright + axe | 유효 |
| [0006](../adr/0006-design-system.md) | 디자인 시스템과 모션 | CI 색을 의미 토큰으로, 상태는 색+아이콘+레이블, designbookmark 모션 참고 | 유효(모션 원본 사용 방식은 0018이 대체) |
| [0007](../adr/0007-interim-email-code-auth.md) | 임시 인증: 회사 이메일 일회용 코드 | OIDC 전까지 회사 도메인 6자리 코드 로그인, 비밀번호 없음, 인증은 포트 뒤 | 유효(전달 채널은 0013·0016이 조정) |
| [0008](../adr/0008-vercel-deployment-topology.md) | Vercel 배포 구성과 외부 서비스 | Vercel 프로젝트 2개, 웹이 `/api/*`를 프록시해 같은 출처 쿠키 | 부분 유효: DB(Neon)는 0014, 메일(Resend)은 0012→0013→0015가 대체 |
| [0009](../adr/0009-session-and-authorization.md) | 세션, 권한 판정, 공통 모듈 보완 | DB 세션(`tig_session`, 토큰 해시), Origin 검사, 순수 함수 `authorize`, 다른 부문 단건은 404, 공통 모듈 artifacts·taxonomy·inbox·search 추가 | 부분 유효: 세션 시간은 0010→0013, `authorize` 위치(`shared/authz`)는 0029가 대체 |
| [0010](../adr/0010-auth-hardening.md) | 인증 보강 | 챌린지 쿠키로 브라우저 결합, 관리자 비상 코드, 2시간/12시간 세션, 자동 갱신은 활동 아님 | 유효(세션 시간은 0013이 대체) |
| [0011](../adr/0011-brand-visual-style.md) | 아시아나IDT 브랜드 화면 스타일 | 네이비 브랜드 영역, 공항 키비주얼, 출도착 보드 타일, Pretendard | 유효 |
| [0012](../adr/0012-gmail-smtp-for-mvp.md) | MVP 인증 메일은 Gmail SMTP | Resend 대신 Gmail SMTP(앱 비밀번호) | Superseded by 0013 (SMTP 어댑터는 0015가 다시 채택) |
| [0013](../adr/0013-twilio-sms-login-and-7day-session.md) | Twilio 문자·메일과 7일 세션 | 가입은 이메일+문자 코드, 로그인은 문자, 휴대폰 AES-256-GCM, 세션 7일(설정 가능) | 부분 유효: 메일은 0015, 문자는 0016이 대체. 7일 세션 유효 |
| [0014](../adr/0014-supabase-database.md) | Supabase PostgreSQL(도쿄) | Supabase PG 17, `app_rw` + 트랜잭션 풀러, 마이그레이션은 소유자 + 세션 풀러, Data API 권한 회수, `hnd1`, 명시적 `@Inject`·`@ValidBody`·커밋 명세 | 유효 |
| [0015](../adr/0015-mail-via-gmail-smtp-sms-via-twilio.md) | 메일은 Gmail SMTP, 문자는 Twilio | Twilio 체험 계정 제약으로 메일만 SMTP로 | 부분 유효: 문자는 0016이 대체 |
| [0016](../adr/0016-mvp-sms-bypass-email-login.md) | MVP 문자 모의 발송, 로그인 코드는 이메일 | `SMS_DRIVER=bypass`: 문자 미발송, 로그인 코드는 회사 메일로 | 유효(MVP 운영 설정) |
| [0017](../adr/0017-fixed-code-service-admin.md) | 운영 관리자 고정 코드 | 메일함 없는 공용 관리자 계정만 `FIXED_CODE`, 감사에 `fixed: true` | 유효(헌장의 좁은 예외) |
| [0018](../adr/0018-designbookmark-originals-out-of-repo.md) | designbookmark 원본은 저장소 밖 | 라이선스 불명 원본 제거, 모션은 동작만 보고 새로 구현 | 유효 |
| [0019](../adr/0019-artifact-multiple-divisions.md) | 산출물은 사업부문을 하나 이상 | `artifact_division` 집합, `COMMON` 단독, 권한은 "부문 중 하나라도" | 유효 |
| [0020](../adr/0020-shared-review-workflow.md) | 다중 검토 워크플로 공통 모듈 | 검토 테이블·규칙을 `reviews` 모듈로, 영역은 `ReviewProfile` 등록 | 유효 |
| [0021](../adr/0021-adr-proposals-and-reviewer-requirements.md) | 수행팀 ADR 제안, 검토자 요건 | 수행팀도 ADR 제안(검토 요청 불가, 아키텍트가 넘겨받음), `reviewerRequirements` 확장 지점 | 유효 |
| [0022](../adr/0022-sequential-approval-stages.md) | 단계(순차) 결재 | `artifact_reviewer.stage`, `approvalStages`, 현재 단계만 결정, 마지막 단계가 결과 입력 | 유효(리뷰·컴플라이언스 사용) |
| [0023](../adr/0023-ai-provider-and-agent-execution.md) | AI 제공자 추상화와 에이전트 실행 | `AdvisorModel` 포트 + Vercel AI SDK, 도구·제출 도구 루프(30회), 시스템이 인용 검증, 202 + `waitUntil` + 폴링 | 유효 |
| [0024](../adr/0024-object-storage.md) | 첨부는 Supabase Storage 비공개 버킷 | `ObjectStorage` 포트, 서명 URL 직접 업로드, 확인 단계 검사, 개발은 로컬 어댑터 | 유효 |
| [0025](../adr/0025-ai-chat-streaming.md) | AI 채팅 응답 흘려 보내기 | 접수 응답을 SSE로, 생성은 `BackgroundRunner`로 분리, 진행은 DB, 끊기면 폴링 | 유효(Vercel 경유 버퍼링 확인은 남음) |
| [0026](../adr/0026-a2ui-advice-surface.md) | A2UI 권고 결과 화면 | A2UI v1.0 메시지 + 거버넌스 카탈로그 + 자체 렌더러, AI는 배치·강조만(`submit_layout`) | 유효 |
| [0027](../adr/0027-in-process-events-and-cron.md) | 프로세스 내 이벤트와 Cron | 연쇄 처리는 같은 트랜잭션의 `EventBus`, 시간 기반 작업은 Vercel Cron 3개, Outbox 없음(외부 전달 보장이 필요해지면 재도입) | 유효(헌장 1.6.0) |
| [0028](../adr/0028-typesafe-calibrated-judgments.md) | TypeSafe Jev 보정 판정 | `Judge` 포트 + `JudgeGate`(키·스위치·부문 전송 통제·가림·지표·감사), 실패는 판정 없이 진행, `jev-1.14.0` 고정 | 유효(spec 011) |
| [0029](../adr/0029-authz-location-and-cross-module-reads.md) | 권한 판정 위치와 모듈 간 읽기 | `authorize`는 `shared/authz`, 다른 모듈 테이블은 조회 전용으로만 읽고 쓰기는 소유 모듈 공개 서비스로, PR 리뷰로 확인 | 유효 |

## 결정의 흐름

```mermaid
flowchart LR
  subgraph auth["인증"]
    a7["0007 이메일 코드"] --> a10["0010 보강"] --> a13["0013 문자·7일"]
    a13 --> a15["0015 메일=SMTP"] --> a16["0016 문자 bypass"]
    a12["0012 Gmail SMTP"] -. superseded .-> a13
    a17["0017 고정 코드"]
  end
  subgraph infra["배포·데이터"]
    a8["0008 Vercel 2프로젝트"] --> a14["0014 Supabase"]
    a8 --> a12
    a24["0024 Storage"]
  end
  subgraph arch["구조"]
    a1["0001 모노레포"] --> a3["0003 계약"]
    a4["0004 백엔드"] --> a9["0009 세션·권한·공통 모듈"]
    a4 --> a27["0027 이벤트·Cron"]
    a9 --> a29["0029 authz·교차 읽기"]
    a9 --> a19["0019 부문 집합"]
    a9 --> a20["0020 공통 검토"] --> a21["0021 제안·요건"] --> a22["0022 단계 결재"]
  end
  subgraph ai["AI"]
    a23["0023 제공자·에이전트"] --> a25["0025 채팅 SSE"]
    a23 --> a26["0026 A2UI"]
    a23 --> a28["0028 보정 판정"]
    a24 --> a23
  end
  subgraph ui["화면"]
    a2["0002 프론트엔드"] --> a6["0006 디자인 시스템"] --> a11["0011 브랜드"]
    a6 --> a18["0018 모션 원본 제외"]
  end
```

011(보정 판정)의 TypeSafe Jev 도입은 ADR-0028로, 012(프로젝트 허브)의 교차 모듈 조회 규칙은 ADR-0029로 남겼다.
