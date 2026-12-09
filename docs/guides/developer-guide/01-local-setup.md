# 01 로컬 셋업

## 1. 도구와 저장소 준비

Windows PowerShell 또는 macOS 터미널(zsh)에서 Git, Node.js 22.12 이상, pnpm 10.20.0, Docker Desktop을 준비합니다. 저장소 접근 권한이 있는 GitHub 계정을 사용합니다.

macOS에서는 Apple 메뉴의 **이 Mac에 관하여**에서 칩을 확인하고 Apple silicon 또는 Intel용 Docker Desktop을 설치합니다. Docker Desktop을 실행하고 엔진이 시작될 때까지 기다립니다. [Docker Desktop macOS 설치 안내](https://docs.docker.com/desktop/setup/install/mac-install/)

### Windows PowerShell

```powershell
git --version
node --version
pnpm --version
docker compose version
docker info --format '{{.ServerVersion}}'
git clone https://github.com/Hyunsoo-Kang/ti-arch-governance.git
Set-Location ti-arch-governance
git status --short --branch
```

### macOS 터미널

```zsh
git --version
node --version
pnpm --version
docker compose version
docker info --format '{{.ServerVersion}}'
git clone https://github.com/Hyunsoo-Kang/ti-arch-governance.git
cd ti-arch-governance
git status --short --branch
```

Docker 서버 버전과 현재 Git 브랜치가 표시되면 다음 단계로 진행합니다. Docker 연결 오류가 나면 Docker Desktop의 엔진이 시작됐는지 확인합니다.

## 2. 환경 파일과 DB 준비

API·웹의 예제 환경 파일을 각각 `.env.local`로 복사합니다. 파일이 있으면 값을 확인합니다.

### Windows PowerShell

```powershell
if (!(Test-Path apps/api/.env.local)) { Copy-Item apps/api/.env.example apps/api/.env.local }
if (!(Test-Path apps/web/.env.local)) { Copy-Item apps/web/.env.example apps/web/.env.local }
```

### macOS 터미널

```zsh
if [ ! -e apps/api/.env.local ]; then
  cp apps/api/.env.example apps/api/.env.local
fi
if [ ! -e apps/web/.env.local ]; then
  cp apps/web/.env.example apps/web/.env.local
fi
```

### 공통 설정과 DB 실행

| 파일   | 로컬 설정                                                                                                                          |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| API    | `DATABASE_URL=postgresql://app_rw:app_rw@localhost:5432/tig`, `MIGRATION_DATABASE_URL=postgresql://owner:owner@localhost:5432/tig` |
| API    | `ALLOWED_EMAIL_DOMAINS=example.com`, `BOOTSTRAP_ADMIN_EMAILS=admin@example.com`, `MAIL_DRIVER=capture`, `SMS_DRIVER=bypass`        |
| API    | `PORT=4000`, `ALLOWED_ORIGINS=http://localhost:3000`                                                                               |
| API    | `AUTH_CODE_PEPPER`, `PII_ENCRYPTION_KEY` 각각 32바이트 이상의 별도 임의 값. `CRON_SECRET`을 쓸 경우 별도 임의 값                   |
| 웹     | `API_ORIGIN=http://localhost:4000`                                                                                                 |
| API·웹 | `INTERNAL_PROXY_SECRET`은 16자 이상의 동일한 임의 값                                                                               |

임의 값이 필요할 때마다 `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`를 실행합니다. 생성한 값은 로컬 환경 파일에만 저장합니다. DB를 초기화하기 전에 두 연결 모두 이번 로컬 DB를 가리키는지 확인합니다.

로컬에서 외부 AI와 Supabase를 사용하지 않으면 API 환경 파일에서 값이 비어 있는 `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `TYPESAFE_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` 줄 앞에 `#`을 붙입니다. 이 선택 변수들은 설정하는 경우 유효한 값이 필요합니다. 첨부 테스트에는 예제 파일의 `OBJECT_STORAGE=local`을 사용합니다.

설치된 pnpm 버전이 10.20.0과 다르면 명령 앞의 `pnpm`을 Windows에서는 `npx.cmd --yes pnpm@10.20.0`으로, macOS에서는 `npx --yes pnpm@10.20.0`으로 바꿔 실행할 수 있습니다.

```text
pnpm install --frozen-lockfile
docker compose up -d db
docker compose exec db pg_isready -U owner -d tig
```

`pg_isready`가 `accepting connections`를 출력하면 실행합니다.

```text
pnpm --filter api prisma migrate deploy
pnpm --filter api prisma db seed
```

## 3. 서버 시작과 로그인

두 운영체제에서 저장소 루트에서 아래 명령을 실행합니다.

```text
pnpm --filter api dev:user admin@example.com '로컬 관리자' DTI
pnpm --filter api dev:grant admin@example.com admin
pnpm --filter api seed:reviews
pnpm dev
```

[웹](http://localhost:3000)에서 시험 계정 `admin@example.com`의 로그인 코드를 요청합니다. 로컬 설정의 `SMS_DRIVER=bypass`는 로그인 코드를 이메일 경로로 보내고, `MAIL_DRIVER=capture`는 그 메일을 로컬 DB에 기록합니다. 별도 터미널에서 저장소 루트로 이동해 `pnpm --filter api mail:last admin@example.com`으로 코드를 확인하고 같은 브라우저에서 입력합니다. 로그인 후 셸 화면이 열리고 [API 문서](http://localhost:4000/api/v1/docs)가 조회되면 초기 셋업이 끝난 것입니다.

| 증상               | 확인할 곳                                                                               |
| ------------------ | --------------------------------------------------------------------------------------- |
| DB 연결 실패       | `docker compose ps`, 두 DB URL의 대상과 역할, 포트 5432 사용 여부                       |
| 웹의 API 연결 실패 | API 프로세스, 4000 포트, `API_ORIGIN`과 양쪽 프록시 비밀값 일치 여부                    |
| 로그인 코드가 없음 | 시험 도메인 허용 여부, `SMS_DRIVER=bypass`, `MAIL_DRIVER=capture`, 요청한 계정의 이메일 |
| clone·push에서 403 | 현재 인증 계정과 저장소 읽기·쓰기 권한을 각각 확인                                      |

브라우저 격리 실행은 [로컬 E2E 가이드](../e2e-local.md)를 따릅니다.
