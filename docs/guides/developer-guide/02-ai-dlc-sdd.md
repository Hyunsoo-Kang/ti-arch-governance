# 02 AI-DLC와 SDD로 기능 개발하기

AI-DLC는 요구 정의, 구현·검증, 운영에 걸쳐 AI와 사람이 협업하는 개발 방식입니다. 이 저장소에서는 SDD(Spec-Driven Development)를 적용해 Spec Kit 명세와 인수 조건을 구현·검증의 기준으로 씁니다. 단계 구분은 AWS의 Inception, Construction, Operations를 참고합니다. [AWS AI-DLC 소개](https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle/)

| 단계      | 사람이 결정하는 일                   | AI에 맡기는 일과 산출물                           |
| --------- | ------------------------------------ | ------------------------------------------------- |
| 요구 정의 | 사용자, 문제, 범위, 성공 조건        | 기존 규칙과 코드 조사, `spec.md` 및 명확화 질문   |
| 계획·구현 | 설계 경계, 권한, 데이터 및 계약 영향 | `plan.md`, `tasks.md`, 일관성 검토, 구현과 테스트 |
| 검토·운영 | 병합·배포 여부, 장애 대응            | PR 설명용 검증 결과 정리, 배포 및 확인 항목 점검  |

## Spec Kit 실행 방법

저장소의 [통합 설정](../../../.specify/integration.json)은 Claude Code의 셸 스크립트 방식을 사용합니다. 저장소 루트에서 도구를 열고 작업 대상 브랜치와 명세 경로를 전달합니다. Claude Code에서는 `/speckit-specify`처럼 실행합니다. Codex에서 대응 스킬이 제공되는 환경에서는 `$speckit-specify`처럼 호출합니다. 아래 터미널 명령은 실행 환경과 대상 경로를 확인하는 데 사용합니다.

### Windows PowerShell

Git for Windows의 Git Bash와 Python 3를 준비합니다. 아래 Git Bash 경로는 기본 설치 예시입니다. 다른 위치에 설치했다면 해당 실행 파일 경로를 사용합니다.

```powershell
$gitBash = 'C:/Program Files/Git/bin/bash.exe'
& $gitBash --version
& $gitBash -lc 'python3 --version || python --version || py -3 --version'
```

### macOS 터미널

zsh에서 저장소의 `.sh` 스크립트를 `bash`로 실행합니다.

```zsh
bash --version
python3 --version
```

### 브랜치와 명세를 연결한 뒤 실행

1. 새 작업은 [브랜치와 PR](03-branch-and-pr.md)의 `pnpm feature:new`로 시작합니다. 기존 기능 수정은 이미 있는 `specs/NNN-slug/`를 선택합니다.
2. AI에 정확한 브랜치와 `specs/NNN-slug/spec.md`를 지정합니다. `.specify/extensions.yml`의 `before_specify` 훅이 다른 브랜치를 만들 수 있으므로 실행 전에 훅을 확인합니다. 실행 도구에서 훅의 재사용 인자를 전달할 수 없는 경우에는 이미 생성된 명세 파일을 지정해 요구사항과 인수 조건을 직접 작성합니다. 자동 커밋 훅도 실행 전에 확인합니다.
3. 기능 디렉터리를 명시해 Spec Kit가 해석한 경로를 확인합니다. 아래의 `055-developer-guide`는 예시이며 자신의 작업 디렉터리로 바꿉니다. 출력의 `FEATURE_DIR`과 `FEATURE_SPEC`이 선택한 경로인지 확인합니다.

Windows PowerShell

```powershell
$env:SPECIFY_FEATURE_DIRECTORY = 'specs/055-developer-guide'
& $gitBash .specify/scripts/bash/check-prerequisites.sh --json --paths-only
```

macOS zsh

```zsh
export SPECIFY_FEATURE_DIRECTORY=specs/055-developer-guide
bash .specify/scripts/bash/check-prerequisites.sh --json --paths-only
```

같은 터미널에서 AI 도구를 시작하거나, 이미 열린 AI 도구에는 대상 명세 경로를 직접 전달합니다.

> 현재 브랜치의 `specs/055-developer-guide/spec.md`를 대상으로 요구사항과 인수 조건을 정리해 줘. `pnpm feature:new`로 브랜치를 만들었으니 현재 브랜치와 명세를 재사용해. 계획과 작업 목록도 같은 디렉터리에 작성해.

경로 확인 출력의 `BRANCH`는 `055-developer-guide`처럼 기능 이름으로 표시될 수 있습니다. 실제 Git 브랜치와 upstream은 `git status --short --branch`로 확인합니다.

| 실행 순서           | 입력·확인할 결과                                                      |
| ------------------- | --------------------------------------------------------------------- |
| `speckit-specify`   | 사용자 문제와 범위 → `spec.md`의 사용자 시나리오·인수 조건            |
| `speckit-clarify`   | 구현에 영향을 주는 미결 사항이 있을 때 사용 → 합의 내용을 명세에 반영 |
| `speckit-plan`      | 확정된 명세 → `plan.md`의 설계·영향 범위·검증 방식                    |
| `speckit-tasks`     | 명세와 계획 → `tasks.md`의 순서·완료 조건                             |
| `speckit-analyze`   | 명세·계획·작업 비교 → 누락·충돌 검토 결과와 수정 사항                 |
| `speckit-implement` | 검토된 작업 목록 → 구현, 실제 검증 결과, 확인된 작업의 완료 표시      |

템플릿 해석이 Python 오류로 멈추면 스크립트를 실행하는 Bash에서 실제 Python 3 실행 파일에 접근할 수 있는지 확인합니다. 오류를 해결한 뒤 중단된 단계부터 다시 진행합니다.

## 실습 · 기술 기준표 고객사 필터

이미 구현된 [053 고객사 기능](../../../specs/053-clients/spec.md)을 실습 사례로 읽습니다. 기술 기준표에서 고객사를 고르면 선택한 고객사의 맥락으로 기술을 판정합니다. 같은 기술에 범위가 겹치면 고객사·부문·전사 순으로 우선합니다. 예제 진행 중 기존 동작을 확인하고 필요한 변경만 식별합니다.

1. **Specify** · 사용자가 기준표에서 고객사를 선택하고 해제하는 흐름을 적습니다. 인수 조건에 선택한 고객사 기준 우선, 다른 고객사 규칙 제외, 해제 시 기본 조회를 포함합니다.
2. **Clarify** · 부문을 바꾸면 선택한 고객사를 비울지, 고객사 변경 시 목록 페이지를 초기화할지 기존 UI와 요구사항을 확인합니다. 변경할 동작만 결정해 명세에 적습니다.
3. **Plan** · 기준표 UI 및 필터 상태 → 생성 API 타입 → API 요청 DTO와 조회 → 범위 판정 순으로 영향 경로를 찾습니다. 기존 기능이면 대상 `specs/`를 명시합니다.
4. **Tasks · Analyze** · 명세와 작업에 같은 인수 조건이 있는지 확인합니다. 예를 들어 필터 상태, API 필터와 권한, 브라우저의 선택·해제를 각각 확인할 작업으로 남깁니다.
5. **Implement · Verify** · 기존 목록 및 공통 범위 규칙을 재사용합니다. 각 확인 항목에 실행 명령이나 브라우저 결과를 기록하고 성공한 작업을 완료 표시합니다.
6. **PR · Operations** · PR에 대상 명세, 변경 동작, 검증 결과, DB 영향과 배포 확인 항목을 정리합니다. 병합과 운영 반영은 팀 절차에 따릅니다.

실습을 시작할 때 AI에 이렇게 요청할 수 있습니다.

> 053 고객사 명세와 기술 기준표의 필터·API·범위 판정 코드를 확인해 줘. 고객사를 선택했을 때, 해제했을 때, 다른 부문 고객사를 요청했을 때의 기대 동작을 정리해. 현재 구현과 차이가 있으면 먼저 기록하고, 기존 명세를 대상으로 계획과 작업을 제안해.

새 기능은 [브랜치와 PR](03-branch-and-pr.md)의 시작 절차를 적용합니다. 기존 기능을 수정할 때는 기존 명세와 작업 번호를 사용하고, 사용자 동작·API 계약·DB 정책이 달라질 때 관련 명세와 검증 항목도 갱신합니다.

AI에 소스, 로그 또는 첨부를 제공하기 전에 [AI 사용 보안 가이드](07-ai-security.md)에서 공유 범위와 데이터 처리 규칙을 확인합니다.
