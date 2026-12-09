# Architecture Decision Records

플랫폼 자체의 기술 결정 기록이다. 헌장(`.specify/memory/constitution.md`)이 원칙을, ADR이 구체적 선택을 담는다.

| 번호 | 제목 | 상태 |
| --- | --- | --- |
| [0001](0001-monorepo-structure.md) | pnpm 모노레포 구조 | Accepted |
| [0002](0002-frontend-stack.md) | 프론트엔드 스택 | Accepted |
| [0003](0003-api-contract-and-client.md) | API 계약과 클라이언트 생성 | Accepted |
| [0004](0004-backend-architecture.md) | 백엔드 아키텍처 | Accepted (비동기 결정은 0027로 대체) |
| [0005](0005-testing-tools.md) | 테스트 도구 | Accepted |
| [0006](0006-design-system.md) | 디자인 시스템과 모션 | Accepted |
| [0007](0007-interim-email-code-auth.md) | 임시 인증: 회사 이메일 일회용 코드 | Accepted |
| [0008](0008-vercel-deployment-topology.md) | Vercel 배포 구성과 외부 서비스 | Accepted |
| [0009](0009-session-and-authorization.md) | 세션, 권한 판정, 공통 모듈 보완 | Accepted (권한 판정 위치는 0029로 대체) |
| [0010](0010-auth-hardening.md) | 인증 보강: 브라우저 결합, 비상 코드, 세션 시간 | Accepted |
| [0011](0011-brand-visual-style.md) | 아시아나IDT 브랜드 화면 스타일 | Accepted |
| [0012](0012-gmail-smtp-for-mvp.md) | MVP 인증 메일은 Gmail SMTP로 보낸다(ADR-0008의 메일 결정 대체) | Superseded by 0013 |
| [0013](0013-twilio-sms-login-and-7day-session.md) | MVP 인증: Twilio 문자·메일과 7일 세션 | Accepted |
| [0014](0014-supabase-database.md) | DB는 Supabase PostgreSQL(도쿄)로 한다(ADR-0008의 DB 결정 대체) | Accepted |
| [0015](0015-mail-via-gmail-smtp-sms-via-twilio.md) | MVP 메일은 Gmail SMTP, 문자는 Twilio(ADR-0013의 메일 결정 대체) | Accepted |
| [0016](0016-mvp-sms-bypass-email-login.md) | MVP 동안 문자는 모의 발송, 로그인 코드는 이메일(ADR-0015의 문자 결정 대체) | Accepted |
| [0017](0017-fixed-code-service-admin.md) | 메일함이 없는 운영 관리자 계정은 고정 코드로 로그인한다 | Accepted |
| [0018](0018-designbookmark-originals-out-of-repo.md) | 라이선스가 확인되지 않은 designbookmark 원본은 저장소에 두지 않는다 | Accepted |
| [0019](0019-artifact-multiple-divisions.md) | 산출물은 사업부문을 하나 이상 가진다 | Accepted |
| [0020](0020-shared-review-workflow.md) | 다중 검토 워크플로를 공통 모듈로 둔다 | Accepted |
| [0021](0021-adr-proposals-and-reviewer-requirements.md) | 수행팀은 ADR을 제안하고, 검토 프로필은 검토자 요건을 더할 수 있다 | Accepted |
| [0022](0022-sequential-approval-stages.md) | 검토 공통 모듈은 단계(순차) 결재를 지원한다 | Accepted |
| [0023](0023-ai-provider-and-agent-execution.md) | AI 제공자를 추상화하고 에이전트는 도구·제출 도구로 waitUntil 안에서 돈다 | Accepted |
| [0024](0024-object-storage.md) | 첨부 파일은 Supabase Storage 비공개 버킷에 둔다 | Accepted |
| [0025](0025-ai-chat-streaming.md) | AI 채팅 답은 접수 응답으로 SSE를 흘리고 진행은 DB에 남긴다 | Accepted |
| [0026](0026-a2ui-advice-surface.md) | 권고 결과 화면은 A2UI v1.0 + 자체 렌더러 + 거버넌스 카탈로그 | Accepted |
| [0027](0027-in-process-events-and-cron.md) | 모듈 간 연쇄 처리는 프로세스 내 이벤트로, 시간 기반 작업은 Vercel Cron으로(ADR-0004의 비동기 결정 대체) | Accepted |
| [0028](0028-typesafe-calibrated-judgments.md) | 보정 판정은 TypeSafe Jev를 `Judge` 포트 뒤에 두고 보조 신호로만 쓴다 | Accepted |
| [0029](0029-authz-location-and-cross-module-reads.md) | 권한 판정은 `shared/authz`에, 다른 모듈 테이블은 조회 전용으로만 읽는다(ADR-0009의 권한 판정 위치 대체) | Accepted |
| [0030](0030-client-scope.md) | 부문 아래 고객사를 두고, 고객사 범위는 부문 노출에 고객사 판정을 더한다 | Accepted |
| [0031](0031-proposal-grounding.md) | 제안 초안은 해법 서술에 인용을 요구하지 않고, 제약은 서버가 넣는다 | Accepted |

새 ADR은 다음 번호로 만들고, 결정을 바꿀 때는 기존 ADR을 고치지 않고 새 ADR로 대체(Superseded)한다.
