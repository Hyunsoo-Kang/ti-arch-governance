# ADR-0002: 프론트엔드 스택

- 상태: Accepted
- 날짜: 2026-11-19

## 맥락

영업·수행팀 등 비아키텍트 사용자가 많아 접근성과 한국어 사용성이 중요하다(헌장 원칙 VI).
API 타입은 OpenAPI에서 생성한 것만 사용해야 한다(헌장 원칙 III).

## 결정

| 영역 | 선택 |
| --- | --- |
| 프레임워크 | Next.js App Router. 기본은 Server Component, 상호작용 부분만 Client Component |
| UI | shadcn/ui(Radix 기반) + Tailwind CSS. 공통 컴포넌트는 `shared/ui` |
| 서버 상태 | TanStack Query. 전역 상태 라이브러리는 필요가 입증되기 전에는 도입하지 않음 |
| 폼 | React Hook Form + zod |
| i18n | `next-intl`, 기본 로케일 `ko` |

폴더 구조는 Feature-based(FSD 경량)로 한다.

- `app/`: 라우트. 얇게 유지한다.
- `features/<영역>`: 화면, 훅, API 호출.
- `shared/`: ui, lib.
- 의존 방향은 `app → features → shared`로만 하며, feature끼리 직접 import하지 않는다.

## 결과

- Radix 기반 컴포넌트로 키보드 조작과 포커스 관리를 기본으로 확보한다.
- 컴포넌트에서 직접 `fetch`하지 않고 TanStack Query 훅을 거친다.

## 검토한 대안

- MUI, Ant Design: 커스터마이징과 번들 크기 부담으로 기각.
- Redux, Zustand: 서버 상태가 대부분이라 현재는 불필요.
