# ADR-0001: pnpm 모노레포 구조

- 상태: Accepted
- 날짜: 2026-11-19

## 맥락

백엔드(NestJS)와 프론트엔드(Next.js)가 OpenAPI 계약과 생성 타입을 공유해야 한다(헌장 원칙 III).
저장소를 나누면 계약 변경이 두 저장소에 걸쳐 동기화되어야 한다.

## 결정

pnpm 워크스페이스 모노레포로 구성한다.

| 경로 | 역할 |
| --- | --- |
| `apps/api` | NestJS 백엔드 |
| `apps/web` | Next.js 프론트엔드 |
| `packages/api-client` | OpenAPI 명세에서 생성한 타입·클라이언트 |
| `packages/config` | 공유 ESLint·TypeScript·Prettier 설정 |

## 결과

- 계약 변경과 생성 클라이언트 갱신이 하나의 PR에서 함께 검토된다.
- Vercel 프로젝트 구성(단일/분리)은 첫 feature의 plan에서 결정하고 별도 ADR로 남긴다.

## 검토한 대안

- 저장소 분리: 계약 동기화 비용이 커서 기각.
- Nx: 현재 규모에 비해 설정이 무거워 기각. 빌드 캐시가 필요해지면 Turborepo를 우선 검토한다.
