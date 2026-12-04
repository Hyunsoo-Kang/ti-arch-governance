# Quickstart: ADR Excel 일괄 초안 등록

## 로컬 실행

저장소의 일반 로컬 실행 절차에 따라 API와 웹을 시작한다. 로컬 API는 `OBJECT_STORAGE=local`을 사용하고, `LOCAL_STORAGE_DIR` 미설정 시 API 작업 디렉터리의 `.local-storage`를 사용한다. 새 로컬 PostgreSQL에 기존 마이그레이션 전체를 적용한다. [API 환경 설정 예제](../../apps/api/.env.example)

1. ADR 작성 또는 제안 권한이 있는 계정으로 [ADR 목록](http://localhost:3000/adrs)을 연다.
2. **일괄 등록 → 템플릿 다운로드**를 눌러 Excel을 작성한다. `ADR` 시트에 임시 번호·제목·주 영역·적용 범위를 적고, 대안을 적을 경우 `대안` 시트에서 같은 임시 번호로 연결한다.
3. 파일을 선택하고 **파일 검증**을 누른다. 오류가 있으면 시트와 셀 주소를 확인해 수정한다. 보완 안내만 있을 때는 등록할 수 있다.
4. **ADR 등록**을 눌러 발급된 번호와 상세 내용을 확인한다. 제안은 해당 부문·영역 아키텍트가 인수하고 기존 검토 흐름으로 진행한다.

## 자동 검증

저장소 루트에서 실행한다. API 통합 테스트는 별도 PostgreSQL 테스트 컨테이너를 사용하므로 Docker가 실행 중이어야 한다.

```bash
pnpm typecheck
pnpm openapi:check
pnpm --filter api test:int adr-import.int.spec.ts advisor.int.spec.ts
```

## 배포 테스트 환경 준비

Preview와 운영 환경의 DB·스토리지·비밀값을 구분한다. 아래 적용과 실환경 검증은 배포 담당자와 진행한다.

1. 대상 PostgreSQL에 [`0033_adr_import_batch`](../../apps/api/prisma/migrations/0033_adr_import_batch/migration.sql)와 [`0034_adr_import_upload`](../../apps/api/prisma/migrations/0034_adr_import_upload/migration.sql)를 순서대로 적용한다. 저장소 루트에서 대상 DB의 `MIGRATION_DATABASE_URL`을 설정한 뒤 기존 배포 절차를 사용한다.

   ```bash
   pnpm --filter api exec prisma migrate deploy
   ```

2. 해당 환경의 Supabase 프로젝트에 **Private** 버킷 `adr-imports`를 생성한다. 파일 한도는 **2 MiB(2,097,152바이트)**이고 허용 유형은 `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`이다. 기존 AI 첨부 버킷은 유지한다.
3. 배포 API의 서버 환경 변수에 `OBJECT_STORAGE=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`을 설정한다. 서비스 키와 Cron 비밀값은 서버에만 보관한다.
4. 테스트 환경에서 업로드 주소 발급, Supabase PUT, JSON 미리보기, ADR 확정을 확인한다. 만료·다른 사용자 접근 시 배치와 ADR이 생성되지 않는지도 확인한다.
5. 예약 실행에서 발급 후 24시간이 지나고 서명·예약이 만료된 Excel 사본만 삭제되는지 본다. 이미 등록한 ADR, 유효한 배치와 파일은 유지돼야 한다.

사용자 API는 [OpenAPI](../../apps/api/src/openapi.json)에서 확인한다. 정리 작업은 사용자용 Scalar에서 제외된 내부 경로 `GET /api/v1/internal/cron/adr-import-cleanup`이며, 기존 Vercel 예약이 매일 00:20 KST에 인증해 호출한다. [스케줄 설정](../../apps/api/vercel.json)
