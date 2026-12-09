# 05 API 코딩 가이드

## 코드의 위치

NestJS API의 기능은 `apps/api/src/modules/<module>/`에서 시작합니다. 예제로 [기준선 모듈](../../../apps/api/src/modules/baselines)을 읽을 수 있습니다.

| 위치              | 책임                                                               |
| ----------------- | ------------------------------------------------------------------ |
| `presentation/`   | 컨트롤러, 입력·응답 DTO, HTTP 매핑과 OpenAPI 메타데이터            |
| `application/`    | 유스케이스, 조회, 권한 확인, 트랜잭션에서 함께 처리할 작업 조율    |
| `domain/`         | 상태 전이, 버전 규칙, 점수 계산 등 프레임워크에 의존하지 않는 판단 |
| `infrastructure/` | Prisma 리포지토리와 외부 연동                                      |
| `index.ts`        | 다른 모듈이 사용할 공개 서비스와 타입                              |

다른 모듈은 공개 진입점 `index.ts`를 이용합니다. 쓰기는 데이터를 소유한 모듈의 공개 서비스에 맡깁니다. 다른 모듈 테이블 조회는 ADR-0029가 정한 조회 모델 또는 권한 확인 후의 보조 조회에서 허용되며 결과에 부문 격리를 적용합니다. lint는 import 경계를 검사하고, 테이블 소유권과 조회 조건은 리뷰에서 확인합니다. [백엔드 아키텍처](../../adr/0004-backend-architecture.md) · [모듈 간 조회와 권한](../../adr/0029-authz-location-and-cross-module-reads.md)

## API 변경 순서

1. 대상 명세에서 사용자 동작, 요청·응답, 권한과 실패 조건을 확인합니다. 새 입력 필드는 DTO로 검증합니다. 오류 응답은 기존 Problem Details 처리 방식을 사용합니다.
2. 서버는 `shared/authz`의 기존 정책과 기능별 조건을 사용합니다. 목록 조회에는 부문 범위를 적용하고, 단건의 다른 부문 접근에는 기존 404 정책을 따릅니다.
3. 도메인 규칙과 저장 변경을 구현합니다. 승인된 본문은 새 버전으로 개정하고, 변경·승인 등 감사가 필요한 동작은 기존 감사 경로에 연결합니다.
4. 계약이 바뀌면 OpenAPI JSON과 웹 생성 타입을 함께 갱신합니다. DB 변경은 Prisma 스키마와 새 마이그레이션에 반영하고, 이미 main에 들어간 마이그레이션은 이력으로 보존합니다.

```powershell
pnpm --filter api openapi
pnpm --filter @tig/api-client generate
pnpm openapi:check
```

## 검증과 리뷰

- 상태 전이·범위 판정·계산은 단위 테스트로 확인합니다.
- API 변경은 실제 PostgreSQL을 사용하는 통합 테스트로 성공 응답, 입력 검증, 인가 실패와 부문 범위를 확인합니다. 로컬에서는 Docker 엔진을 시작한 뒤 `pnpm test:int`를 실행합니다.
- 스키마 변경은 `pnpm migrations:check`와 격리 PostgreSQL의 적용·drift 검사를 확인합니다.
- PR에서 DTO → OpenAPI JSON → 생성 타입을 함께 검토하고, 쓰기 소유권과 감사 기록을 확인합니다.

[개발 헌장](../../../.specify/memory/constitution.md) · [API 계약과 클라이언트](../../adr/0003-api-contract-and-client.md) · [CI 워크플로](../../../.github/workflows/ci.yml)
