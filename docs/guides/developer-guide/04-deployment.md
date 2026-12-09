# 04 배포

저장소는 Vercel에 웹(`apps/web`)과 API(`apps/api`)를 별도 프로젝트로 배포하고 운영 PostgreSQL은 Supabase를 사용합니다. 웹은 `API_ORIGIN`을 통해 API 요청을 전달합니다. Production Branch, Preview의 DB 연결, 반영 담당자는 실제 대시보드와 운영 절차에서 확인합니다. [배포와 운영](../../architecture/06-deployment-operations.md)

## DB 변경이 없는 변경

검증을 마친 PR을 팀 절차에 따라 병합합니다. Vercel에서 대상 커밋의 웹·API 배포 상태와 환경을 확인합니다. 문서 전용 PR은 운영 DB 마이그레이션 대상에서 제외합니다.

## DB 변경이 있는 변경

1. 병합할 브랜치를 최신 `origin/main` 기준으로 정리하고 push CI 성공을 확인합니다.
2. 운영 반영 담당자가 GitHub Actions의 `db-migrate`를 **병합할 브랜치**에서 `status`, `dry-run` 순으로 실행합니다. `status` 출력에서 적용 내역을 확인합니다. `dry-run`은 운영 DB에서 미적용 SQL을 트랜잭션으로 시험하고 되돌리므로 실행 시점을 운영 담당자가 정합니다.
3. 승인 후 같은 브랜치에서 `deploy`를 선택하고 `confirm`에 브랜치 이름을 입력합니다. 결과의 적용 내역과 drift 검사 성공을 확인합니다.
4. 협업 가이드의 운영 반영 순서에 따라 곧바로 main에 병합하고 Vercel 웹·API 배포를 확인합니다. 마이그레이션과 병합 사이 다른 DB 변경을 조율합니다.

## 배포 확인과 실패 대응

배포 커밋을 확인한 후 웹 로그인, 변경 화면의 대표 동작, API 오류 로그를 확인합니다. DB를 바꿨다면 변경 기능의 저장·조회와 마이그레이션 결과도 확인합니다. 각 결과는 실행 링크와 함께 기록합니다.

마이그레이션이 실패하면 배포 순서를 중단하고 Actions의 적용 내역과 DB 상태를 운영 담당자가 확인합니다. 앱 배포가 실패한 경우에는 이전 앱 버전과 현재 스키마의 호환성을 확인한 뒤 재배포 또는 앱 롤백을 판단합니다. 이미 적용한 SQL의 후속 조치는 운영 담당자와 협의합니다.

명령과 입력의 기준은 [db-migrate 워크플로](../../../.github/workflows/db-migrate.yml)와 [협업 가이드](../collaboration.md)입니다.
