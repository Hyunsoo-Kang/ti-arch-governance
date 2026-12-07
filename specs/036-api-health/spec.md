# 036 API 헬스체크와 루트 경로

## 문제

API 배포 주소(`https://ti-arch-governance-api.vercel.app/`)를 열면 `Cannot GET /` — 모든 경로가 `api/v1` 접두사 아래라 루트가 없었다.
가용성을 확인할 엔드포인트도 없어 `/api/v1/divisions` 같은 업무 경로로 대신 확인했다.

## 변경

- `GET /api/v1/health` (로그인 불필요, `Cache-Control: no-store`): DB에 `SELECT 1`(최대 2초) — 닿으면 200 `{ status: "ok", database: "up" }`, 아니면 503 `{ status: "error", database: "down" }`(오류 로그 남김).
- `GET /` (접두사 밖, OpenAPI 문서에서 제외): `{ service, health: "/api/v1/health", docs: "/api/v1/docs" }`.
- 계약: OpenAPI에 `/api/v1/health` 추가(추가만), `@tig/api-client` 재생성.

## Vercel 헬스체크

`apps/api/vercel.json` `redirects`로 배포 루트(`/`)를 `/api/v1/health`로 보낸다(307). Vercel에서 배포를 열면 바로 헬스체크가 보인다. 무료(Hobby) 플랜이라 헬스체크용 크론은 두지 않는다.

## 시험

`test/integration/health.int.spec.ts` — 루트 안내, 정상 200, DB 실패 503, 접두사 밖 `/health`는 404.
