# 함께 작업하기 — 브랜치·CI·Prisma 마이그레이션

둘 이상이 동시에 기능 브랜치(`feature/NNN-slug`)를 진행할 때의 규칙. 전체 흐름은 `docs/architecture/diagrams/delivery-pipeline.html`.

## 브랜치 번호와 CI

- 기능 브랜치는 **`feature/NNN-slug`**, 번호는 001, 002, 003… **순서대로**. 새 기능은 항상
  `pnpm feature:new <slug>`로 시작한다 — origin/main에서 다음 번호 브랜치와 `specs/NNN-slug/`를 만들고 바로 push해 번호를 잡는다.
- '쓴 번호' = main의 `specs/NNN-*` + origin의 번호 붙은 브랜치. 그래서 브랜치마다 `specs/NNN-slug/`가 있어야 한다(병합 뒤 번호가 남는 자리).
- CI(`pnpm feature:check`)가 push마다 본다: 이름 모양, 번호 중복(다른 브랜치·main specs), 번호 건너뛰기, specs 폴더.
  두 사람이 동시에 같은 번호를 잡으면 둘 다 CI에서 걸린다 — 늦게 만든 쪽이 `git branch -m`으로 다음 번호로 바꾸고 specs 폴더도 옮긴다.
- 021 이하(규칙 도입 전, `NNN-slug` 이름·빈 번호 포함)는 그대로 둔다.
- 번호는 만드는 순서다. 병합 순서까지 강제하지는 않는다(두 사람이 나란히 진행).
- E2E(`e2e.yml`)는 main 대상 PR에서 **바뀐 영역 spec만** 돈다(`scripts/e2e-plan.mjs`, 공통 변경이면 전부·화면에 닿지 않으면 생략). main 병합 뒤·매일 밤은 전부.
- **push할 때마다 CI(`ci.yml`)가 돈다**: 브랜치 번호·형식·타입·린트·단위·OpenAPI·마이그레이션 규칙·drift·통합. 초록이어야 다음 단계로.
- 앞 기능 위에 쌓은 브랜치는 앞 것이 main에 들어가면 바로 `git rebase origin/main`. main은 fast-forward로만 병합.
- 저장소가 비공개 무료 플랜이라 GitHub가 병합을 막아 주지 않는다(브랜치 보호 불가). **CI 빨간 브랜치는 병합하지 않는다**.

## Prisma 마이그레이션

스키마(`apps/api/prisma/schema/*.prisma`)가 원천이고, 마이그레이션 폴더는 운영 DB에 적용되는 이력이다.

| 규칙 | 막는 것 | 검사 |
|---|---|---|
| main에 있는 마이그레이션은 고치지·지우지·이름 바꾸지 않는다 | 운영에 이미 적용된 SQL과 저장소가 달라짐 | `pnpm migrations:check` |
| 폴더는 `NNNN_snake_case`, 번호는 겹치지 않는다 | 두 사람이 같은 번호를 만들어 적용 순서가 어긋남 | `pnpm migrations:check` |
| 새 마이그레이션 번호는 main의 마지막 번호보다 크다 | 늦게 들어온 마이그레이션이 이미 적용된 것보다 앞에 끼어듦 | `pnpm migrations:check` |
| 스키마를 바꾸면 반드시 마이그레이션도 | 스키마와 DB가 어긋남(drift) | CI `prisma migrate diff --exit-code` |

### 번호가 겹쳤을 때(상대 것이 먼저 main에 들어옴)

1. `git fetch && git rebase origin/main`
2. 내 마이그레이션 폴더 번호를 main 마지막 번호 + 1로 바꾼다(`git mv`). SQL 내용은 그대로.
3. 로컬 DB에는 옛 이름으로 적용돼 있으니 정리한다. 로컬 전용이라 `pnpm --filter api prisma migrate reset`(데이터 삭제 후 시드)이 가장 단순하다.
4. `pnpm migrations:check`와 drift 검사 통과 확인 후 push.

### 운영 DB 반영 — 수동 실행 workflow(`db-migrate`)

GitHub → Actions → **db-migrate** → Run workflow, 브랜치는 **병합할 그 브랜치**.

1. 브랜치를 `origin/main` 위로 rebase하고 push, CI 초록 확인
2. `mode=status`로 실행 — 운영이 어디까지 적용됐는지 확인. 이어서 `mode=dry-run` — 적용 안 된 마이그레이션을 운영에서 한 트랜잭션으로 실행해 보고 되돌린다(새 CHECK·고유 인덱스를 어기는 행이 있으면 제약 이름과 함께 실패, 데이터는 그대로)
3. `mode=deploy`, `confirm`에 브랜치 이름을 그대로 — workflow가 rebase 여부·그 커밋의 CI 성공·마이그레이션 규칙을 확인한 뒤 반영하고 drift가 없는지 본다
4. 곧바로 main에 fast-forward 병합(→ Vercel 배포). 반영과 병합 사이에 다른 마이그레이션이 끼지 않게 상대에게 알린다

- 한 번에 하나만 돈다(동시 실행 대기). 필요한 Secret: `PROD_MIGRATION_DATABASE_URL`.
- 운영 DB에 손으로 `migrate deploy`하지 않는다 — 반영 기록이 Actions 실행 이력 한 곳에 남게.
- 개인 로컬 DB에서 `migrate dev`로 만든 시험용 마이그레이션은 push 전에 하나로 정리한다.
