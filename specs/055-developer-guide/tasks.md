# 055 개발자 가이드 작업

- [x] T001 [US1] docs/guides/developer-guide/01-local-setup.md에 로컬 셋업을 작성한다.
- [x] T002 [US2] docs/guides/developer-guide/02-ai-dlc-sdd.md에 목록 필터 실습을 작성한다.
- [x] T003 [US3] docs/guides/developer-guide/03-branch-and-pr.md에 브랜치와 PR 절차를 작성한다.
- [x] T004 [US4] docs/guides/developer-guide/04-deployment.md에 배포 절차를 작성한다.
- [x] T005 docs/guides/developer-guide/README.md와 docs/architecture/README.md를 연결하고 링크와 형식을 검사한다.
- [x] T006 [US1] Windows의 깨끗한 clone에서 로컬 DB 초기화부터 웹 로그인까지 재현한다.
- [x] T007 [US5] docs/guides/developer-guide/05-api-coding.md에 API 코딩 규칙과 검증을 작성한다.
- [x] T008 [US6] docs/guides/developer-guide/06-web-coding.md에 웹 코딩 규칙과 검증을 작성한다.
- [x] T009 [US1] docs/guides/developer-guide/01-local-setup.md에 macOS 도구 준비, clone과 환경 파일 설정을 추가하고 명령을 검토한다.
- [ ] T010 [US1] macOS의 깨끗한 clone에서 로컬 DB 초기화부터 웹 로그인까지 재현한다.

- [x] T011 docs/guides/developer-guide/07-ai-security.md에 AI 사용 보안을 추가하고 근거 문서와 링크를 확인한다.
- [x] T012 [US2] [US3] Windows·macOS별 브랜치 생성과 Spec Kit 명세 경로 확인·단계별 실행 방법을 가이드에 추가한다.
- [x] T013 [US3] docs/guides/developer-guide/03-branch-and-pr.md에 dependency-cruiser 개요와 도입 예정 명령을 적는다.
- [x] T014 [US3] dependency-cruiser로 API·웹의 기존 순환을 조사하고, TypeScript 경로 별칭과 검사 대상 범위를 정한다.
- [x] T015 [US3] 루트 `package.json`과 잠금 파일, dependency-cruiser 설정에 `pnpm deps:check`를 추가한다.
- [x] T016 [US3] `.github/workflows/ci.yml`에 검사 단계를 추가하고 CI가 실행하는 명령을 정상 코드와 임시 순환으로 로컬 검증한 후 가이드를 갱신한다.
- [ ] T017 [US3] 변경을 push한 뒤 GitHub Actions의 순환 의존성 검사 결과를 확인한다.

T001부터 진행한다. T003, T004는 각 워크플로에 대조한다. T007과 T008은 앱별 지침과 ESLint 설정을 대조한다. T005는 문서 작성 후 실행하며 T006은 Docker 엔진이 필요하다.

2026-12-09 검증에서 신규 Markdown의 Prettier 검사와 가이드 상대 링크 29개를 확인했다. Windows의 원격 브랜치 신규 clone에서 pnpm 10.20.0으로 의존성을 설치하고 격리 PostgreSQL에 마이그레이션 45개를 적용했다. 기본 시드와 시험 관리자 준비, API 문서 HTTP 200, Edge에서 이메일 코드 로그인과 대시보드 표시를 확인했다. 빈 선택 환경 변수와 로컬 이메일 로그인 경로를 셋업 가이드에 반영했다.

macOS 가이드의 셸 예제 두 개를 Bash 문법 검사로 확인했다. T010은 macOS 장비에서 별도로 실행해야 한다.

T012는 Windows Git Bash에서 실제 명세 경로를 확인했고, macOS용 예제 3개는 Bash 문법 검사로 확인했다.

T014–T016은 API 소스 모듈 771개와 웹 소스 모듈 719개의 검사 통과를 확인했다. 웹의 `@/` 경로 별칭을 포함하는 임시 순환을 넣자 `no-circular` 오류와 경로가 출력되고 종료 코드 1을 반환했다. 임시 파일은 검증 후 제거했다.
