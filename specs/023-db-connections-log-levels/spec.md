# 023 DB 연결 소진과 오류 로그 수준

## 문제 (2026-12-04 운영)

- `(EMAXCONN) max client connections reached, limit: 200` — Supabase 풀러 클라이언트 한도 소진으로 `/me`·목록 API가 500.
  main 배포가 짧은 시간에 여러 번 이어지며 새 인스턴스가 뜨는 동안, 멈춘 옛 인스턴스가 쉬는 연결을 쥔 채 남았다.
- 그 500의 오류 로그(`"level":50`)가 Vercel에서 **info**로 보였다 — 로그를 모두 stdout에 써서, 수집기가 스트림으로 수준을 정한다.

## 변경

- DB 풀: `pg.Pool`을 직접 만들어 쉬는 연결을 5초 뒤 닫고(`idleTimeoutMillis`), `@vercel/functions`의 `attachDatabasePool`로
  인스턴스가 멈추기 전에 쉬는 연결을 닫는다. 인스턴스당 최대 5개는 그대로(더 줄이면 동시 요청의 트랜잭션이 서로 기다릴 수 있음).
- 로그: error·fatal은 stderr, 나머지는 stdout(`splitByLevel`).

## 확인

- 배포 뒤 Vercel 로그에서 오류가 error 수준으로 보이는지, EMAXCONN이 다시 나는지 지켜본다.

- 풀을 직접 만들어 넘기면 Prisma `$disconnect`가 풀을 닫지 않아, 시드·E2E 보조 스크립트가 쉬는 연결이 닫힐 때까지(5초) 끝나지 않았다(E2E가 2배 느려지고 시간 초과). `disposeExternalPool: true`로 함께 닫는다.
