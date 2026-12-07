# 로컬 거버넌스 시연 가이드

원칙과 기술 기준을 확인하고, 프로젝트의 위험 근거와 역할별 열람 범위를 비교한다. 대상은 Docker PostgreSQL의 `tig_demo_029`, API는 `http://localhost:4029`, 웹은 `http://localhost:3029`다. 명령은 저장소 루트의 PowerShell을 기준으로 한다. [요구사항](spec.md) · [검증 기록](tasks.md)

## 1. 처음 준비할 때

[Node 버전](../../.nvmrc)과 [pnpm 버전](../../package.json)을 맞추고 Docker를 실행한다. 로컬 PostgreSQL 컨테이너에서 DB가 존재하는지 먼저 확인한다.

```powershell
docker compose up -d db
docker compose exec -T db pg_isready -U owner -d postgres
docker compose exec -T db psql -U owner -d postgres -At -c "SELECT datname FROM pg_database WHERE datname = 'tig_demo_029';"
```

조회 결과가 비었을 때만 생성한다. Compose는 새 볼륨을 초기화할 때 `app_rw` 역할을 만든다. 이미 존재하는 볼륨에 역할이 없다면 로컬 DB 설정을 먼저 확인한다. [Compose 설정](../../docker-compose.yml) · [로컬 초기화 SQL](../../apps/api/prisma/local-init.sql)

```powershell
docker compose exec -T db createdb -U owner tig_demo_029
docker compose exec -T db psql -U owner -d tig_demo_029 -v ON_ERROR_STOP=1 -c "GRANT CONNECT ON DATABASE tig_demo_029 TO app_rw;"
```

### API 및 시드 터미널

아래 설정은 현재 PowerShell에 적용한다. DB 사용자 비밀번호는 로컬 Compose 설정에 맞춰 입력하고, 입력할 비밀번호에 URL 예약 문자가 있어도 연결 문자열에서 사용할 수 있도록 인코딩한다. API·웹에 같은 로컬 프록시 비밀값을 입력한다. 새 DB에서 최초로 정한 PII 암호화 키는 이후에도 같은 DB와 함께 사용한다. 시연 설정은 터미널을 닫으면 사라지므로 다음 실행에서도 동일한 값을 입력한다.

```powershell
$appPassword = [Uri]::EscapeDataString((Read-Host '로컬 app_rw 비밀번호'))
$ownerPassword = [Uri]::EscapeDataString((Read-Host '로컬 owner 비밀번호'))
$env:DATABASE_URL = "postgresql://app_rw:${appPassword}@127.0.0.1:5432/tig_demo_029"
$env:MIGRATION_DATABASE_URL = "postgresql://owner:${ownerPassword}@127.0.0.1:5432/tig_demo_029"
$env:NODE_ENV = 'development'
$env:PORT = '4029'
$env:ALLOWED_ORIGINS = 'http://localhost:3029'
$env:ALLOWED_EMAIL_DOMAINS = 'example.com'
$env:BOOTSTRAP_ADMIN_EMAILS = 'admin@example.com'
$env:PII_ENCRYPTION_KEY = Read-Host '로컬 PII 암호화 키 (32바이트 이상)'
$env:AUTH_CODE_PEPPER = Read-Host '로컬 인증 코드 pepper (32바이트 이상)'
$env:INTERNAL_PROXY_SECRET = Read-Host '로컬 API와 웹 공통 프록시 비밀값 (16자 이상)'
$env:MAIL_DRIVER = 'capture'
$env:SMS_DRIVER = 'bypass'
$env:MAIL_FROM = 'demo@example.com'
$env:AI_PROVIDER = 'scripted'
$env:OBJECT_STORAGE = 'local'
```

저장소의 스크립트는 기존 `.env.local`도 읽을 수 있다. 실행 전 두 DB URL의 호스트와 DB 이름을 확인하고, `.env.local`에 고정 로그인 코드 설정이 있다면 제외한 시연 환경을 사용한다. 비밀번호, 인증 코드와 키는 로컬에서만 취급한다. [API 설정 예시](../../apps/api/.env.example) · [Prisma 연결 설정](../../apps/api/prisma.config.ts)

```powershell
pnpm install --frozen-lockfile
pnpm --filter api prisma migrate deploy
pnpm --filter api prisma db seed
pnpm --filter api dev:user admin@example.com '시연 관리자' DTI
pnpm --filter api dev:grant admin@example.com admin
pnpm --filter api seed:dev
pnpm --filter api seed:principles
pnpm --filter api seed:baselines demo
pnpm --filter api seed:reviews demo
pnpm --filter api seed:compliance demo
pnpm --filter api seed:decisions demo
pnpm --filter api seed:projects demo
pnpm --filter api seed:decisions cardx
pnpm --filter api seed:projects health-029
```

기본 시드는 기술·팀 등 기준 데이터를 넣는다. `seed:dev`와 원칙·기준선 시드로 원칙 및 기술 사례를 만들고, 리뷰와 평가 시드 후 기본 프로젝트를 구성한다. `cardx`는 기존 CARDX에 AA·TA·DA 결정을 연결한다. `health-029`는 CARDX와 CKIN의 게이트 계획을 조정하고 MFGQ를 구성한다. 오류가 발생하면 해당 단계부터 확인한다. [API 명령 목록](../../apps/api/package.json) · [ADR 시드](../../apps/api/scripts/seed-decisions.ts) · [프로젝트 시드](../../apps/api/scripts/seed-projects.ts)

## 2. 기존 시연 DB를 다시 쓸 때

Docker DB를 띄우고 API 환경을 같은 DB와 동일한 PII 키로 설정한다. 스키마 변경이 들어왔다면 `pnpm --filter api prisma migrate deploy`로 보류 마이그레이션을 적용한다. 화면만 확인할 때는 시드를 다시 실행할 필요가 없다. 상태 시연 기준일을 갱신하거나 두 보강 시드의 재실행을 확인할 때는 다음 순서를 사용한다.

```powershell
pnpm --filter api seed:projects health-029
pnpm --filter api seed:decisions cardx
```

T007에서 양쪽 시드를 실행할 때마다 대상 프로젝트 ID 3개, 시스템 연결 6건, 게이트 연결 4건과 CARDX의 ADR 3건이 유지됐다. 게이트 기한은 실행일 기준 상대 날짜이므로 연결 자체와 별도로 비교한다. 기본 `demo` 시드는 최초 준비에 사용하며, 보강 후 `seed:projects demo`를 실행하면 CARDX·CKIN 게이트 일정에 기본값이 다시 적용된다.

## 3. API·웹 시작 및 로그인

API 설정을 적용한 터미널에서 `pnpm --filter api dev`를 실행한다. 웹은 저장소 루트의 별도 PowerShell에서 시작한다.

```powershell
$env:API_ORIGIN = 'http://localhost:4029'
$env:INTERNAL_PROXY_SECRET = Read-Host 'API 터미널과 동일한 로컬 프록시 비밀값'
pnpm --filter web exec next dev --port 3029
```

[웹 로그인](http://localhost:3029/login)에서 가상 계정 이메일을 넣고 코드를 요청한다. 이 가이드의 `MAIL_DRIVER=capture`와 `SMS_DRIVER=bypass` 조합은 로그인 코드를 로컬 메일함에 저장한다. **API 환경 변수를 적용한 PowerShell**에서 API 실행 전 별도 창을 준비하거나 동일 환경을 다시 설정한 터미널에서 다음처럼 요청한 이메일의 메일을 조회한다. 코드는 요청한 브라우저에서 입력한다. [웹 환경 예시](../../apps/web/.env.example) · [메일 조회 스크립트](../../apps/api/scripts/mail-last.ts)

```powershell
pnpm --filter api mail:last admin@example.com
```

| 가상 계정                        | 역할·부문   | 확인할 화면                                         |
| -------------------------------- | ----------- | --------------------------------------------------- |
| `admin@example.com`              | 시연 관리자 | 원칙·기술 기준표, 세 프로젝트의 건강 상태 필터      |
| `seed-kim-ta@example.com`        | 금융 TA     | CARDX 상세, 작성 중 AA·TA·DA 결정 세 건 및 개별 ADR |
| `seed-park-delivery@example.com` | 금융 수행팀 | CARDX 상세 접근 및 미참여 초안 비노출               |
| `seed-park-ta@example.com`       | 항공 TA     | CKIN 상세 접근, 타 부문 CARDX와 개별 ADR 접근 제한  |

## 4. 화면 검증표

프로젝트는 [프로젝트 목록](http://localhost:3029/projects)의 이름·코드 검색에서 `CARDX`, `MFGQ`, `CKIN`을 검색해 연다. 프로젝트 UUID와 ADR 번호는 DB마다 달라질 수 있다. CARDX의 ADR 링크는 상세의 **결정(ADR)** 영역에서 찾는다.

| 화면                                                                                                                        | 기대값                                                                                                                                       | 기존 실측                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [AA 원칙 목록](http://localhost:3029/principles?area=AA) · [카탈로그](http://localhost:3029/principles/catalog) · 원칙 상세 | **도메인 경계와 느슨한 결합**이 AA·전사 공통·승인으로 일치한다. 원칙 목록에는 AA(애플리케이션)·TA(인프라)·DA(데이터) 원칙이 영역별로 나뉜다. | T008에서 `PRN-AA-0001@v1`을 AA 필터와 카탈로그에서 찾고 상세 승인을 확인했다. 번호 검색의 원인은 미검증이다.              |
| [기준선 목록](http://localhost:3029/baselines) · [금융 기술 기준표](http://localhost:3029/baselines/radar?division=FIN)     | Kafka와 Vault 표준, Oracle Database 금지, 공통 CentOS 퇴출 예정                                                                              | T008에서 금융 승인 기준선 `BSL-TA-0002@v1` 상세와 금융 필터의 유효 기술 11항목이 일치했다.                                |
| [위험](http://localhost:3029/projects?health=risk) · CARDX 상세                                                             | 착수 게이트 기한 초과로 위험                                                                                                                 | T006·T009에서 목록과 상세의 착수 게이트 기한 초과 1건을 확인했다.                                                         |
| [주의](http://localhost:3029/projects?health=watch) · MFGQ 상세                                                             | 설계 게이트 14일 이내, 위험 신호 없음                                                                                                        | T006·T009에서 설계 임박 신호 한 건을 확인했다.                                                                            |
| [양호](http://localhost:3029/projects?health=ok) · CKIN 상세                                                                | 위험·주의 신호 없음                                                                                                                          | T006·T009에서 양호 필터와 상세 안내가 일치했다.                                                                           |
| CARDX 결정 및 개별 ADR                                                                                                      | 금융 TA는 초안 3건 열람, 금융 수행팀은 프로젝트 열람과 초안 제한, 항공 TA는 CARDX 열람 제한                                                  | T005·T009에서 금융 TA의 AA `ADR-0006`, TA `ADR-0007`, DA `ADR-0008` 직접 열람과 수행팀·항공 TA의 직접 ADR 404를 확인했다. |
| [종료 상태](http://localhost:3029/projects?status=closed)                                                                   | 종료 사례가 기본 진행 목록에서는 제외되고 종료 필터에서 표시된다.                                                                            | T009에서 **법인 차량 관제**로 확인했다. 타 부문 프로젝트는 권한 범위 밖이라 목록에서 빠지고 직접 주소도 404가 표시됐다.   |

T010에서는 문서의 명령을 저장소의 스크립트·설정과 대조하고 T001~T009의 실측을 인용했다. 이 문서의 최초 설치·시드 명령 전체와 메일 캡처 로그인 절차를 그대로 따라 하는 새 환경의 종단 재현은 미검증이다. 기존 브라우저 검증은 이미 준비된 시연 환경에서 수행했다.
