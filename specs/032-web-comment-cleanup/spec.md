# 032 web-comment-cleanup

웹·공통 코드의 불필요한 주석을 정리한다. 동작은 바꾸지 않는다(주석과 남는 빈 줄만).

## 범위

`apps/web/src/**`, `apps/web/e2e/**`, `apps/web/*.config.*`, `packages/rules/**`, 루트 `scripts/*.mjs`,
`.github/workflows/*.yml`. `apps/api`와 생성 파일(`packages/api-client/src/schema.d.ts`)은 제외.

## 기준

- 지운다: 코드·이름이 이미 말하는 것을 되풀이하는 주석, 변경 이력·지난 버그 서술("전에는 ~"), 주석 처리된 코드·
  묵은 TODO, 지금 코드와 맞지 않는 주석(틀리면 고치거나 지운다), 정의부 주석의 중복.
- 남긴다(길면 줄인다): 왜 그런지(UX·접근성 결정, 업무 규칙, React/Next 동작, 보안, 도구 우회, eslint-disable 사유),
  명세 추적 id(FR·US·SC·R·헌장), 워크플로·루트 스크립트의 운영 규칙, `packages/rules`의 내보낸 규칙 JSDoc.
- 애매하면 남긴다. 문체만 바꾸지 않는다.

## 결과

| 대상 | 정리 전 | 정리 후 |
|---|---|---|
| JS/TS 주석 줄(682개 파일, TypeScript 스캐너로 셈) | 1085 | 1083 |
| 워크플로 주석 줄(`#` 23 + 스크립트 안 `//` 1) | 24 | 24(한 줄에서 이력 서술만 뺌) |

- 지운 주석: 상수가 `@tig/rules` 별칭 import로 옮겨 가며 대상 없이 남은 JSDoc(`answer-rules.ts`), 함수 이름을
  되풀이한 JSDoc(`a2ui.ts` `major`).
- 줄인 주석: 이력 서술 세 곳(`ci.yml` "전에는 한 작업에 이어 붙여 약 9분", `a11y.spec.ts` "006에서 … 추가",
  `advisor.spec.ts` "009부터").
- 기존 주석 대부분이 이미 이유·규칙·추적 id를 담고 있어 남겼다. 주석 처리된 코드·TODO·eslint-disable은 없었다.

## 검증

- 범위 안 JS/TS 파일 전부를 주석·공백을 걷어 낸 토큰으로 `origin/main`과 비교: 677개 동일, 다른 파일 0.
- 워크플로 4개 YAML 파싱 정상.
- `pnpm --filter web typecheck`·`lint`·`test`, `pnpm --filter @tig/rules test`, `pnpm format:check` 통과.
