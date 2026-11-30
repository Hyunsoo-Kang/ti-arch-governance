# 로컬 E2E 실행 가이드

## 기본 (`pnpm test:e2e`)

Playwright가 API를 :4000에 직접 띄우고(`MAIL_DRIVER=capture`, `SMS_DRIVER=capture`), 웹은 :3000의 dev 서버를 쓴다(없으면 띄움).
CI(`.github/workflows/e2e.yml`)도 이 방식이다. `pnpm dev`가 떠 있으면 :4000이 겹쳐 실행되지 않는다.

## `pnpm dev`를 띄워 둔 채로 실행 (`e2e:isolated`)

```bash
pnpm --filter web e2e:isolated                      # 전체
pnpm --filter web e2e:isolated e2e/shell.spec.ts    # 일부 (Playwright 인자 그대로 전달)
```

`E2E_ISOLATED=1`로 Playwright를 실행해, 개발 서버와 겹치지 않는 포트에 E2E 전용 서버를 띄우고 끝나면 내린다.

| | 개발 서버 (`pnpm dev`) | E2E 전용 (`e2e:isolated`) |
|---|---|---|
| API | :4000 (`SMS_DRIVER=bypass` 등 `.env.local`) | :4100, `MAIL_DRIVER=capture`, `SMS_DRIVER=capture`, `ALLOWED_ORIGINS=http://localhost:3100` |
| 웹 | :3000 `next dev` (`.next/dev`) | :3100 `next build` + `next start` (`.next`), `API_ORIGIN=http://localhost:4100` |

- 명시한 환경 변수가 `.env.local` 값보다 우선한다. DB는 기존처럼 `apps/api/.env.local`의 로컬 개발 DB를 쓴다.
- 웹은 매번 새로 빌드한다(1~2분). dev 서버는 `.next/dev`를 쓰므로 빌드가 dev 서버를 건드리지 않는다.
- `next build`가 `apps/web/next-env.d.ts`를 바꿔 쓰므로 빌드 직후 `git checkout`으로 되돌린다(작업 트리가 깨끗하게 유지됨).
- :4100이나 :3100이 이미 쓰이고 있으면 Playwright가 시작하지 않고 오류를 낸다.
- git worktree에서 돌릴 때는 `apps/api/.env.local`, `apps/web/.env.local`이 있어야 한다(gitignore 대상이라 복사 필요).
