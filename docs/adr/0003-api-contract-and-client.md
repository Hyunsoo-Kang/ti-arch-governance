# ADR-0003: API 계약과 클라이언트 생성

- 상태: Accepted
- 날짜: 2026-11-19

## 맥락

헌장 원칙 III은 계약 우선 API, 입력 검증, 단일 에러 포맷, 생성 타입 사용을 요구한다.

## 결정

- 명세는 `@nestjs/swagger` 데코레이터에서 생성하고, 생성된 `openapi.json`을 저장소에 커밋해
  CI에서 diff를 검토한다.
- 문서 UI는 Scalar(`@scalar/nestjs-api-reference`)를 쓴다. Production 문서는 로그인한 사용자만 볼 수 있다.
- 입력은 DTO + `class-validator`로 검증하고, `ValidationPipe`의 `whitelist`와
  `forbidNonWhitelisted`를 켠다.
- 에러는 RFC 9457 Problem Details(`type`, `title`, `status`, `detail`, `traceId`)로 응답한다.
- 프론트엔드 클라이언트는 `openapi-typescript`로 타입을 생성하고 `openapi-fetch`로 호출하며,
  `packages/api-client`에 둔다.
- 호환성을 깨는 변경은 버전 경로(`/v2`)나 사전 공지로 관리한다.

## 결과

- 백엔드 DTO 변경이 프론트엔드 타입 오류로 즉시 드러난다.

## 검토한 대안

- Swagger UI: 문서 가독성 때문에 Scalar를 선택.
- orval: 훅까지 생성하지만, 생성 코드가 많아 `openapi-fetch` + 직접 작성 훅을 선택.
- tRPC: OpenAPI 명세를 외부 연동과 AI 기능에 재사용할 수 없어 기각.
