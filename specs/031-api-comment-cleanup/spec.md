# 031 api-comment-cleanup

API(`apps/api`) 코드에서 불필요한 주석을 걷어 낸다. 코드 동작은 바꾸지 않는다(주석과 그 자리에 남는 공백만).

## 범위

- `apps/api/src/**`(생성물 `src/generated/**`, `src/openapi.json` 제외), `test/**`, `scripts/**`,
  `prisma/schema/*.prisma`, `prisma/seed.ts`
- 마이그레이션 SQL, `apps/web`, `packages`, 루트 스크립트는 다루지 않는다.

## 기준

지운다:

- 이름·시그니처가 이미 말하는 것을 되풀이하는 주석
- 변경 이력·지난 버그를 적은 주석("~하던 것" 등) — git 이력에 있다
- 주석 처리된 코드, 이미 끝난 TODO, 코드에 없는 동작을 말하는 주석(틀린 주석은 고치거나 지운다)
- 정의에 이미 있는 주석을 되풀이하는 주석

남긴다(길면 줄인다):

- 이유: 업무 규칙, 제약·불변식, 드러나지 않는 결정, 보안·권한 근거, 동시성·트랜잭션 근거, 성능 이유
- 명세 추적 번호(FR-xxx, US#, SC-xxx, R#, 헌장 …)
- 외부 도구·라이브러리 우회, eslint-disable 사유, 모듈 경계(index·포트)에서 타입이 말하지 않는 것을 알려 주는 JSDoc
- 애매하면 남긴다. 문체만 바꾸려고 고치지 않는다.

## 결과

- 주석 줄 수(범위 안 756개 파일, TypeScript 스캐너·Prisma `//` 기준): 1,926 → 1,910
- 기존 주석 대부분이 이미 이유·규칙·명세 번호를 적고 있어 지울 것이 적었다. 주석 처리된 코드·남은 TODO는 없었다.
- 틀린 주석(상수를 `@tig/rules`로 옮긴 뒤 남은 주석이 다른 상수에 붙거나 떠 있던 것):
  - `cmp-body.ts`·`adr-body.ts`·`rev-body.ts`의 "커널 title(…)" — 각각 `TECHNOLOGIES_MAX` 앞 빈 자리,
    `SYSTEMS_MAX`, `LINKS_MAX`에 붙어 있었다 → 삭제
  - `needs-review.ts`·`answers.ts`·`action.ts`·`finding.ts`·`taxonomy/domain/system.ts`의 떠 있는 한도 주석 → 삭제
  - `advisor/domain/request.ts`의 "요구사항 한도" 주석이 `REUSE_WINDOW_MS`에 붙어 있었다 → `export { REQUIREMENT_MAX }` 위로
  - `gate-reviews/domain/result.ts`의 결과 규칙(FR-018) 주석이 `parseResult` 위에 있었다 → `checkResult` 위로
- 변경 이력 서술 3곳을 이유로 바꿨다(`adr-writer.ts`, `prisma.service.ts`, `scripts/e2e-helper.ts`).
- 이름을 되풀이하는 주석 8곳을 지웠다.

## 검증

- 주석을 뺀 코드 비교: 범위 안 파일마다 TypeScript 프린터(`removeComments`)로 다시 찍은 결과가 변경 전후 같다.
  Prisma 스키마는 바꾸지 않았다.
- `git diff origin/main -- apps/api`의 바뀐 줄은 모두 주석·빈 줄이다.
- `pnpm --filter api typecheck`, `eslint src test scripts`, `pnpm --filter api test`(112 파일·534 테스트),
  `pnpm --filter api openapi:check`(openapi.json 변화 없음) 통과.
