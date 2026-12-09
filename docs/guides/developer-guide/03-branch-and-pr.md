# 03 브랜치와 PR

## 브랜치 시작

새로 번호를 부여받는 기능은 깨끗한 작업 폴더에서 시작합니다. 두 운영체제 모두 저장소 루트에서 실행합니다.

### Windows PowerShell

```powershell
git status --short --branch
pnpm feature:new customer-radar-filter
git status --short --branch
```

### macOS 터미널

```zsh
git status --short --branch
pnpm feature:new customer-radar-filter
git status --short --branch
```

`customer-radar-filter`를 실제 작업명으로 바꿉니다. 소문자, 숫자, 하이픈을 사용합니다. pnpm 버전 맞추기는 [로컬 셋업](01-local-setup.md)을 따릅니다.

명령은 원격을 fetch하고 `origin/main`을 기준으로 `feature/NNN-slug`를 생성합니다. 이어서 `specs/NNN-slug/spec.md` 자리 커밋을 만들고 push해 번호를 예약합니다. 성공 후 현재 브랜치와 연결된 `origin/feature/NNN-slug`를 확인합니다.

push가 실패하면 두 운영체제 모두 현재 브랜치와 `git log -1 --oneline`을 먼저 확인합니다. 인증 계정의 쓰기 권한과 원격 브랜치 번호 중복을 확인한 뒤, 자리 커밋이 만들어졌고 번호가 유효하다면 현재 브랜치에서 `git push -u origin HEAD`로 이어갑니다.

다음은 [Spec Kit 실행 방법](02-ai-dlc-sdd.md#spec-kit-실행-방법)의 대상 명세 지정과 단계별 실행입니다. 기존 기능을 수정할 때도 대상 명세와 팀의 브랜치 규칙을 먼저 확인합니다.

## PR 준비

1. `origin/main`의 변경을 확인하고 팀 방식으로 통합합니다. 마이그레이션 번호가 충돌하면 최신 main을 기준으로 새 마이그레이션 번호를 정하고 로컬 DB에서 다시 검증합니다.
2. PR에 연결 명세·작업 번호, 사용자 동작, 계약·DB 영향, 실행한 검증과 남은 확인 항목을 적습니다.
3. push CI 결과를 확인합니다. main 대상 PR에서는 E2E가 변경 영역에 따라 선택됩니다. 공통 변경은 전체 실행될 수 있고, 해당 화면 영향이 없으면 생략될 수 있습니다.
4. 리뷰와 필요한 검증을 마친 뒤 팀 병합 규칙을 적용합니다. 협업 가이드는 fast-forward를 명시하며, 최근 main에는 merge commit도 있습니다. 허용하는 병합 방식은 팀이 확인할 사항입니다.

| 변경 범위      | 검증 근거                                       |
| -------------- | ----------------------------------------------- |
| 문서·공통 코드 | 포맷 검사, 코드 변경 시 타입·린트·단위 테스트   |
| API            | OpenAPI 계약과 생성 타입, 해당 통합 테스트      |
| DB             | 마이그레이션 규칙, 격리 PostgreSQL 적용과 drift |
| 웹             | 관련 브라우저 흐름과 접근성                     |

세부 절차는 [협업 가이드](../collaboration.md), [CI](../../../.github/workflows/ci.yml), [E2E](../../../.github/workflows/e2e.yml)를 참고합니다.

## 의존성 검사

dependency-cruiser는 파일 사이의 import 관계를 분석합니다. 예를 들어 A가 B를 읽고 B가 다시 A를 읽으면 순환 의존성으로 보고합니다. 첫 적용 범위는 `apps/api`, `apps/web`의 순환 검사입니다. 계층과 모듈의 직접 import 경계는 기존 ESLint 검사로 확인합니다.

Windows PowerShell과 macOS zsh 모두 저장소 루트에서 아래 명령을 실행합니다. GitHub Actions의 린트 작업도 같은 명령을 실행합니다.

```text
pnpm deps:check
```

순환이 있으면 오류와 함께 파일 경로가 출력됩니다. 경로를 따라 순환을 끊고 명령을 다시 실행합니다. 검사 대상은 앱 소스의 실행 시점 의존성이며, 타입 전용 import와 API 생성 코드는 제외합니다. [dependency-cruiser 규칙 문서](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md)
