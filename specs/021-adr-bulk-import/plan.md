# Implementation Plan: ADR Excel 일괄 초안 등록

**Branch**: `021-adr-bulk-import` | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

## Summary

ADR 목록의 일괄 등록 화면에서 Excel을 객체 스토리지로 직접 전송하고, 업로드 ID로 미리보기를 요청한다. 확정 API는 기존 ADR 작성 서비스를 사용해 초안 또는 제안을 만들고, 인수·검토·승인은 건별로 진행한다. 기존 작성 권한과 단건 워크플로를 적용한다.

## Technical Context

| 영역 | 구성 |
| --- | --- |
| 화면 | Next.js App Router, 한국어 UI, `/adrs/import`, OpenAPI 생성 클라이언트 |
| API·저장 | NestJS `decisions` 모듈, Prisma, PostgreSQL |
| 객체 스토리지 | 로컬 파일 어댑터, 배포 대상 Supabase 비공개 `adr-imports` 버킷 |
| 예약 실행 | Vercel Cron `20 15 * * *` UTC, 매일 00:20 KST, `CRON_SECRET` Bearer 인증 |

## Constitution Check

| 항목 | 적용 및 리뷰 범위 |
| --- | --- |
| 추적성 | 확정은 기존 ADR 생성·버전·감사 로직을 재사용한다. 예약 작업은 임시 업로드 객체와 만료된 배치 행에만 적용한다. 임시 DB 행의 물리 삭제가 헌장에 부합하는지는 팀 리뷰 항목이다. |
| 보안 | 로그인 사용자, 업로드 소유자, 예약 만료를 확인한 뒤 객체를 읽는다. 확정에서 작성 권한과 카탈로그 상태를 재확인한다. |
| API 계약 | 사용자 API 3개는 OpenAPI와 생성 타입으로 제공한다. 내부 Cron은 사용자용 Scalar에서 제외하고, 별도 내부 OpenAPI 계약 관리 여부를 팀 리뷰에서 확인한다. |
| 테스트 | 실제 PostgreSQL에서 권한·동시성·롤백·정리를 검증했다. Chrome에서 정상·실패 직접 업로드를 확인했다. 팀 CI와 배포 테스트 환경 검증은 후속 작업이다. |
| 배포 | 브라우저가 서명 URL로 파일을 스토리지에 직접 PUT한다. Prisma 마이그레이션 및 배포 환경별 저장소 설정을 사용한다. |

[개발 헌장](../../.specify/memory/constitution.md)

## Project Structure

### Documentation

- [기능 명세](spec.md)
- [작업 목록](tasks.md)
- [로컬 검증·배포 준비](quickstart.md)

### Source Code

| 역할 | 소스 |
| --- | --- |
| 화면과 템플릿 | [등록 화면](../../apps/web/src/app/%28shell%29/adrs/import/page.tsx) · [등록 폼](../../apps/web/src/features/adrs/adr-import-form.tsx) · [배포 템플릿](../../apps/web/public/templates/adr-import-v1.xlsx) |
| 예약·검증·확정 | [컨트롤러](../../apps/api/src/modules/decisions/presentation/adr-import.controller.ts) · [예약 서비스](../../apps/api/src/modules/decisions/application/adr-import-uploads.ts) · [XLSX 파서](../../apps/api/src/modules/decisions/infrastructure/adr-workbook.ts) · [확정 서비스](../../apps/api/src/modules/decisions/application/adr-import-commit.ts) |
| DB | [0033 배치](../../apps/api/prisma/migrations/0033_adr_import_batch/migration.sql) · [0034 업로드 예약](../../apps/api/prisma/migrations/0034_adr_import_upload/migration.sql) |
| 정리 | [정리 서비스](../../apps/api/src/modules/decisions/application/adr-import-cleanup.ts) · [예약 설정](../../apps/api/vercel.json) |

## Screen & API Contract

| 단계 | 계약 | 동작 |
| --- | --- | --- |
| 업로드 주소 발급 | `POST /api/v1/adrs/bulk-imports/uploads` | 파일명, MIME 유형, 크기를 검증하고 서버 생성 키에 대한 서명 URL과 `uploadId`, 두 만료 시각을 발급한다. |
| 파일 전송 | 서명 URL에 `PUT` | Excel 바이트를 파일 저장소에 직접 전송한다. 배포 환경에서는 Supabase, 로컬에서는 개발 파일 어댑터를 사용한다. |
| 미리보기 | `POST /api/v1/adrs/bulk-imports/preview` | JSON `{ uploadId }`를 받는다. 소유자·만료·실제 파일 크기와 형식을 확인하고 기존 파서로 검증한다. 오류와 보완을 구분하며 등록 가능한 경우 `importId`를 발급한다. |
| 확정 | `POST /api/v1/adrs/bulk-imports/{importId}/commit` | 기존 배치의 정규화된 입력으로 ADR을 생성한다. 같은 배치의 재시도는 보관 기간 동안 같은 등록 결과를 반환한다. |
| 정리 | `GET /api/v1/internal/cron/adr-import-cleanup` | 만료 배치와 정리 기한이 지난 Excel 객체를 대상으로 실행한다. 운영 환경에서 최초 호출을 검증한다. |

[OpenAPI](../../apps/api/src/openapi.json) · [기존 객체 스토리지 결정](../../docs/adr/0024-object-storage.md)

## Data Model & Retention

- `adr_import_upload`는 소유자, 객체 키, 예약·서명 만료, 정리 상태와 성공한 미리보기 응답을 관리한다. 서명 URL 자체는 보관하지 않는다. 동일 예약은 고유 배치 연결과 행 잠금으로 중복 생성을 막는다.
- `adr_import_batch`는 정규화된 초안이나 확정 결과를 관리한다. 예약 ID는 선택적 고유 관계이므로 기존 배치도 읽을 수 있다. 미리보기는 30분, 확정 결과는 확정 후 24시간 유효하다.
- 서버에서 발급한 업로드 ID는 15분, 서명 URL은 운영 2시간·로컬 10분이다. 파일 전송을 마쳤다면 서명 URL이 만료돼도 업로드 ID의 유효기간 안에 미리보기를 요청할 수 있다.
- 업로드 예약 발급 후 24시간이 지나고 서명과 예약이 만료된 객체를 다음 일일 실행에서 정리한다. 이미 삭제된 객체는 완료 처리하고 실패한 삭제는 다음 실행에서 다시 시도한다. 정리 후 캐시된 미리보기 응답을 비운다. 등록된 ADR과 버전은 기존 저장 구조에 유지된다.

## Verification

- 기준 `origin/main` `0b64b8c` 위 통합본에서 타입·OpenAPI와 PostgreSQL 통합 41건을 통과했다. Chrome에서 템플릿, 업로드 실패·만료·재시도, 정상 PUT과 JSON 미리보기, 등록 후 상세 진입을 검증했다.
- 로컬 확인용 DB에서 정상 파일 등록 결과인 제안을 금융 TA가 인수하고 검토를 요청했다. 지정 검토자 두 명이 승인한 뒤 승인 상태와 대안 선택을 확인했다.
- 이전 기준의 전체 실행에서는 단위 530건이 통과했고, PostgreSQL 통합 251건 중 250건이 통과했다. 전역 검색 p95 1건은 전체 실행에서 실패했고, 해당 스위트 단독 재실행은 3건 모두 통과했다. 최신 기준 전체 CI는 아직 확인 전이다.

[ADR 통합 테스트](../../apps/api/test/integration/adr-import.int.spec.ts)

## Complexity Tracking

임시 업로드와 ADR 등록 배치를 각각 저장한다. 파일을 올리고 미리보기를 요청하지 않은 경우에도 객체 키를 추적해 정리할 수 있고, 미리보기와 확정 결과의 보관 기한을 독립적으로 관리할 수 있다.

## 알려진 기존 문제(이번 범위 밖)

- **검토 요청자의 자기 승인** — 요청자가 검토자로도 지정된 경우 본인의 요청을 승인할 수 있는 기존 ADR 검토 흐름이 확인됐다. 검토자 자격과 자기 승인 제한은 별도 검토 항목이다.
- **ADR 목록의 제안 상태 표시** — 상세 화면이 `제안`인 ADR이 목록에서는 `작성 중`으로 표시되는 기존 문제가 확인됐다. 목록과 상세의 상태 표기 일치는 별도 수정 항목이다.

두 항목은 기존 ADR 검토·목록 동작에 대한 기록이며, 이번 일괄 등록 인수 범위에서 제외한다.
