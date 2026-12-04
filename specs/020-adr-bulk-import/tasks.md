---
description: "ADR Excel 일괄 초안 등록 구현 및 검증 추적"
---

# Tasks: ADR Excel 일괄 초안 등록

**Input**: [spec.md](spec.md) · [plan.md](plan.md)

**Format**: `[ID] [Story] 작업`. 체크는 현재 소스와 로컬 검증 기록으로 확인한 완료를 뜻한다.

## Phase 1: 기존 경로 구현 완료

- [x] T001 [US1] 배포용 한글 템플릿과 일괄 등록 화면 연결. [등록 폼](../../apps/web/src/features/adrs/adr-import-form.tsx)
- [x] T002 [US2] XLSX 머리글·입력 제한·임시 키·수식·셀 위치 검사 및 오류/보완 분리. [파서](../../apps/api/src/modules/decisions/infrastructure/adr-workbook.ts) · [미리보기](../../apps/api/src/modules/decisions/application/adr-import-preview.ts)
- [x] T003 [US3] 배치 모델과 만료 인덱스, 소유자 연결, 상태별 입력·결과 제약 적용. [마이그레이션](../../apps/api/prisma/migrations/0033_adr_import_batch/migration.sql)
- [x] T004 [US1][US3] 행 잠금과 권한 재확인, 기존 ADR 저장, 확정 결과 재사용을 한 트랜잭션에 연결. [확정 서비스](../../apps/api/src/modules/decisions/application/adr-import-commit.ts)
- [x] T005 [US3] 만료 배치 정리 및 매일 00:20 KST 내부 예약 호출 구성. [정리 서비스](../../apps/api/src/modules/decisions/application/adr-import-cleanup.ts) · [스케줄](../../apps/api/vercel.json)
- [x] T006 [US1][US2] 사용자 API 명세와 생성 클라이언트 타입 반영. [OpenAPI](../../apps/api/src/openapi.json) · [생성 타입](../../packages/api-client/src/schema.d.ts)

## Phase 2: 기존 경로 로컬 검증 완료

- [x] T007 [US1] 정상 Excel 1건을 금융 TA 제안 `ADR-0005@v1`로 등록하고 상세의 대안과 결정을 확인했다. [검증 방법](quickstart.md)
- [x] T008 [US2] 제목 누락, 11건, 항공 입력 권한 실패에서 오류 표시와 확정 불가를 확인했다. [검증 방법](quickstart.md)
- [x] T009 [US1][US3] PostgreSQL에서 제안 인수·검토·승인, 동시 확정, 소유자·만료·권한 회수, 카탈로그 변경, 전체 롤백, 만료 정리를 확인했다. [일괄 등록 통합 테스트](../../apps/api/test/integration/adr-import.int.spec.ts)
- [x] T010 단위 281건, PostgreSQL 통합 161건, 기존 ADR Chrome E2E 2건, 타입·린트·OpenAPI·로컬 Prisma 검증 기록을 확인했다. [검증 범위](plan.md#verification)

- [x] T015 최신 main 통합본(`d0bde42`와 동일한 변경)에서 타입·OpenAPI 및 PostgreSQL 통합 246건을 확인했다. ADR 일괄 등록 전용 9건은 별도로 실행했다. 직접 업로드의 검증 기록은 Phase 4에서 관리한다. [검증 범위](plan.md#verification)

## Phase 3: 직접 업로드 구현 준비와 구현

- [x] T016 [US4][FR-008][FR-010] 업로드 수명과 원본 정리 기준을 정했다. 서명 URL 운영 2시간·로컬 10분, 업로드 ID 15분, 원본은 발급 24시간 후 첫 일일 정리에서 삭제하고 실패는 다음 일일 실행에서 재시도한다. 기존 DB 배치의 30분·24시간은 유지한다. 팀 헌장·내부 API 결정은 T011에서 추적한다. [정리 정책](plan.md#data-model--retention)
- [x] T017 [US4][FR-008][FR-009][FR-010] 업로드 예약 모델과 0034 마이그레이션을 추가했다. 객체 키·소유자·만료·정리 상태와 배치의 고유 연결을 정의했다. ADR 전용 저장소 경계를 계획에 기록했으며 어댑터 연결은 T019에서 구현한다. Prisma 검증·생성과 새 PostgreSQL의 기존 ADR 일괄 등록 통합 테스트 9건을 통과했다. [예약 저장 모델](plan.md#data-model--retention)
- [x] T018 [US4][FR-008][FR-009][SC-005] 예약 발급과 미리보기 실패를 재현하는 통합 테스트를 작성한다. 권한 미보유, 실제 2 MiB 초과, 미전송 객체, 만료, 다른 사용자 ID, 중복 미리보기 요청을 포함한다. 서명 URL 만료 후 유효한 업로드 ID의 검증, 업로드 ID 만료 후 유효한 배치의 확정, 동일 업로드 동시 미리보기에서 배치 한 건·동일 결과를 확인한다. 실패 사례에서 배치·ADR 생성 0건을 확인한다. 구현 전 실행 결과 기존 9건 통과, 신규 4건은 예약 API의 예상된 404로 실패했다. T019 구현 후 신규 4건을 포함해 ADR 13건을 통과했다. [통합 테스트 위치](../../apps/api/test/integration/adr-import.int.spec.ts)
- [x] T019 [US4][FR-008][FR-009] 예약 API가 작성 권한과 선언된 입력을 검증한 뒤 서명 URL을 발급하도록 구현한다. 미리보기 본문을 JSON `{ uploadId }`로 변경한다. 소유자와 만료를 객체 접근 전에 확인하고, 실제 크기·형식을 확인한 다음 기존 파서에 연결한다. 같은 업로드의 중복 요청에는 기존 미리보기 결과를 재사용하도록 처리한다. [일괄 등록 컨트롤러](../../apps/api/src/modules/decisions/presentation/adr-import.controller.ts) · API 타입 검사와 ADR·AI 권고 PostgreSQL 통합 40건을 통과했다. 화면과 생성 계약은 T020에서 갱신했다.
- [x] T020 [US1][US4][FR-008][FR-009] OpenAPI와 생성 타입을 갱신하고, 폼의 검증 버튼에 예약 → PUT → 미리보기를 연결한다. 전송 실패와 만료 시 재시도를 안내한다. 확정 결과와 기존 인수·검토 흐름은 유지한다. 웹 타입·변경 파일 린트·포맷 검사를 통과했고, 브라우저 검증 결과는 T022에 기록했다. [등록 폼](../../apps/web/src/features/adrs/adr-import-form.tsx)
- [x] T021 [US4][FR-010] 검증 성공·실패·미사용 원본을 발급 24시간 이후 첫 일일 정리에서 삭제하도록 구현한다. 삭제 실패 후 재시도와 이미 삭제된 객체 처리, 유효한 서명 기간 중인 객체 보호, 등록된 ADR·유효 배치 유지에 대한 통합 테스트를 추가한다. 기존 00:20 KST Cron에 연결했다. ADR·AI 권고 PostgreSQL 통합 41건에서 만료 파일·미존재 객체 처리, 삭제 실패 재시도, 유효 파일과 등록된 ADR 보존을 확인했다. [배치 및 원본 정리 서비스](../../apps/api/src/modules/decisions/application/adr-import-cleanup.ts)

## Phase 4: 직접 업로드 검증

- [x] T022 [US4][SC-005] 브라우저에서 정상 파일 선택 → 스토리지 PUT → JSON 미리보기 → 확정을 확인한다. 스토리지 PUT 실패와 업로드 만료를 재현하고, 오류 해소 후 같은 화면에서 다시 진행 가능한지 확인한다. 2026-12-04 분리 DB·로컬 저장소를 사용한 Chrome에서 템플릿 200, PUT 실패와 업로드 ID 만료 시 배치 0건, 재시도 PUT 204·JSON 미리보기 200 및 제안 생성·상세 표시까지 확인했다.
- [x] T023 [US1][US2][US3][US4] 기존 XLSX 제한과 셀 오류, 제안 인수·승인, 동일 배치 확정 재시도, 전체 롤백을 다시 검증한다. 타입·린트·OpenAPI, 새 DB 마이그레이션 및 일괄 등록 통합 테스트 결과를 기록한다. 2026-12-04 타입·린트·OpenAPI 통과, 단위 530건 통과, 전체 통합 250건 통과·검색 성능 1건 실패(p95 1,605ms). 검색 스위트 단독 재실행 3건 통과. 팀 CI 전체 통과 여부는 T013에서 확인한다.

브라우저 승인 흐름 검증(2026-12-04) · 분리된 로컬 DB에서 ADR-0001@v1 제안 등록 → 금융 TA 인수 → 검토 요청 → 지정 검토자 2인 승인 → 승인됨을 확인했다.

## Phase 5: 팀 반영 전 확인

- [ ] T011 직접 업로드 구현·검증 결과를 바탕으로 헌장과의 일치를 다시 확인한다. 임시 배치의 물리 삭제와 내부 Cron API의 OpenAPI 적용 범위는 별도로 팀 판단을 기록한다. [헌장 대조](plan.md#constitution-check)
- [x] T012 팀 브랜치 규칙에 따라 `020-adr-bulk-import`를 사용하고 공유 명세를 이 디렉터리에 작성했다. PR 리뷰는 별도 진행한다.
- [ ] T013 팀 CI에서 타입·린트·포맷·단위·통합·E2E·OpenAPI·마이그레이션 게이트를 확인한다. 일괄 등록 전용 자동 브라우저 E2E와 신규 화면 접근성 검증 범위를 확인한다.
- [ ] T014 배포 대상 DB 마이그레이션(0033·0034)과 운영 예약 첫 호출을 확인한다. 유효 배치는 유지되고 만료 배치만 삭제되는지 점검한다. 비공개 버킷 `adr-imports`(2 MiB·.xlsx 제한)는 자동 생성되지 않으므로 운영 담당자에게 요청한다. [배포 준비](quickstart.md#배포-테스트-환경-준비)

## Dependencies & Execution Order

업로드 정책 결정(T016 완료) → 예약 모델과 저장소 경계(T017) → API 실패 테스트(T018) → 예약·미리보기 구현(T019) → 화면과 계약 연결(T020) 순서다. 정리(T021)는 정책과 예약 모델이 정해진 뒤 구현한다. 브라우저·회귀 검증(T022~T023)과 헌장 검토 뒤 팀 반영을 준비한다. 운영 Cron 확인에는 배포 환경과 마이그레이션이 필요하다.

## Future candidates

별개 업로드 사이의 중복 경고는 검토 후보로 유지한다. 첫 버전 완료 조건에 포함하지 않는다.
