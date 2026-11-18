# ADR-0004: 백엔드 아키텍처 (Modular Monolith, Clean/Hexagonal, 경량 CQRS·EDA)

- 상태: Accepted
- 날짜: 2026-11-19

## 맥락

5개 거버넌스 영역은 서로 참조하지만 규칙은 영역마다 다르다. 배포는 Vercel 서버리스여서 상주 워커와
메시지 브로커를 쓸 수 없다(헌장 기술·배포 제약).

## 결정

- 모듈: 거버넌스 영역 1개 = NestJS 모듈 1개 = Bounded Context 1개.
  - 영역 모듈: principles, baseline, adr, review, compliance.
  - 공통 모듈: auth, audit, users, attachments.
- 모듈 간 호출은 공개 서비스 인터페이스로만 하고, 다른 모듈의 리포지토리에 직접 접근하지 않는다.
- 모듈 내부 계층:
  - `domain`: 순수 TypeScript. Aggregate(원칙·기준선·ADR·리뷰·컴플라이언스 평가), Value Object,
    도메인 이벤트. 상태 전이와 불변 규칙은 여기에 둔다.
  - `application`: Command 핸들러, Query 핸들러, 포트(인터페이스).
  - `infrastructure`: Prisma 리포지토리, Google OIDC, 객체 스토리지, AI 제공자 어댑터.
  - `presentation`: 컨트롤러와 DTO.
- CQRS(경량): 핸들러 1개 = 유스케이스 1개. 읽기는 같은 DB의 조회 전용 쿼리·뷰로 하며, 별도 읽기
  저장소와 Event Sourcing은 쓰지 않는다.
- EDA(경량): 모듈 간 연쇄 처리(예: 원칙 개정 → 하위 ADR·리뷰·컴플라이언스 "재검토 필요")는 도메인
  이벤트로 한다.
  - 같은 트랜잭션 안의 처리는 프로세스 내 이벤트 핸들러로 한다.
  - 트랜잭션 밖 작업(알림 등)은 Outbox 테이블에 기록하고 Vercel Cron이 처리한다.
- 경계 검사는 `eslint-plugin-boundaries`로 한다.

## 결과

- 도메인 로직을 DB 없이 단위 테스트할 수 있다.
- 나중에 특정 모듈을 분리하거나 브로커를 도입해도 이벤트와 포트 경계를 그대로 쓸 수 있다.
- Cron 주기만큼 Outbox 처리가 지연된다. 즉시성이 필요한 처리는 트랜잭션 안 핸들러로 한다.

## 검토한 대안

- 마이크로서비스: 운영 부담 대비 이점이 없어 기각.
- `@nestjs/cqrs` + Event Sourcing: 감사 이력이 이미 추가 전용이라 기각.
- 외부 큐(Kafka, SQS): Vercel에 상주 컨슈머를 둘 수 없어 기각.
