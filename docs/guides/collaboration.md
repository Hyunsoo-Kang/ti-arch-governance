# 함께 작업하기 — 브랜치·CI·Prisma 마이그레이션

둘 이상이 동시에 기능 브랜치(`NNN-slug`)를 진행할 때의 규칙. 전체 흐름은 `docs/architecture/diagrams/delivery-pipeline.html`.

## 브랜치와 CI

- 기능 브랜치는 `NNN-slug`(specs 번호와 같게). 시작 전 `git fetch && git rebase origin/main`.
- **push할 때마다 CI(`ci.yml`)가 돈다**. 형식·타입·린트·단위·OpenAPI·마이그레이션 규칙·drift·통합 검사를 모두 통과해야 다음 단계(다음 specs 번호, PR 리뷰)로 넘어간다.
- 앞 기능 위에 쌓은 브랜치(예: 021이 020 위)는 앞 것이 main에 들어가면 바로 `git rebase origin/main`.
- main은 fast-forward로만 병합. 병합 직전 다시 rebase하고 CI 초록을 확인.
- 저장소가 비공개 무료 플랜이라 GitHub가 병합을 막아 주지 않는다(브랜치 보호 불가). **CI 빨간 브랜치는 병합하지 않는다**는 약속으로 지킨다.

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

### 운영 DB 반영

- 운영 반영(`migrate deploy`)은 **병합할 그 커밋에서, 한 사람이**, 반영 직후 main에 fast-forward 한다. 반영과 병합 사이에 다른 마이그레이션이 끼지 않게 상대에게 알리고 진행한다.
- 반영 전: `prisma migrate status`로 운영이 main과 같은 지점인지 확인. 새 제약(CHECK·고유 인덱스)이 있으면 위반 행이 없는지 먼저 조회한다.
- 반영 후: `prisma migrate diff --from-config-datasource --to-schema prisma/schema`가 빈 결과인지 확인.
- 개인 로컬 DB에서 `migrate dev`로 만든 시험용 마이그레이션은 push 전에 하나로 정리한다.
