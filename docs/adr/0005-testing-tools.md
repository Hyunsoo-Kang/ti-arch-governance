# ADR-0005: 테스트 도구

- 상태: Accepted
- 날짜: 2026-11-19

## 맥락

헌장 원칙 IV는 도메인 단위 테스트, 실제 PostgreSQL 통합 테스트, 핵심 워크플로 E2E를 요구한다.

## 결정

| 대상 | 도구 |
| --- | --- |
| 백엔드 단위·통합 | Vitest + `@nestjs/testing`, 통합 테스트는 Testcontainers(PostgreSQL) |
| 프론트엔드 컴포넌트 | Vitest + Testing Library |
| E2E | Playwright (ADR 상태 전이, 리뷰 승인, 컴플라이언스 평가) |
| 접근성 | Playwright + `@axe-core/playwright` |

## 결과

- 백엔드와 프론트엔드가 같은 테스트 러너(Vitest)를 쓴다.
- 통합 테스트는 실제 PostgreSQL을 쓰므로 CI에 Docker가 필요하다.

## 검토한 대안

- Jest: NestJS 기본이지만 ESM·속도 면에서 Vitest를 선택.
- 인메모리 DB(SQLite, pg-mem): 실제 PostgreSQL과 동작이 달라 기각.
