---
description: "AI 아키텍처 추천·검증 구현 작업 목록"
---

# Tasks: AI 아키텍처 추천·검증 (AI Architecture Advisor)

**Input**: `specs/007-ai-architecture-advisor/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 결정적 도메인 규칙(가림·인용 판정·한도·중복·추출·스키마): 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패·영업 가림 포함). 에이전트는 각본 모델(research R14)로 돌린다.
- 화면 흐름: E2E + axe(라이트·다크), `e2e:isolated`, 각본 모델
- 002~006의 단위·통합·E2E는 회귀로 계속 통과해야 한다. 커널 `artifact.project_id`·목록 필터와 ADR·리뷰 작성 화면이 바뀌기 때문이다.
- 실제 Claude 품질은 자동 테스트 대상이 아니다(`advisor:smoke`, quickstart 수동 확인).

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별로 phase를 나눈다.

- 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다(필드 이름은 data-model 표기 그대로).
- 근거는 `research.md`의 R 번호로 적는다.
- 커널·기존 모듈 변경은 `contracts/kernel-changes.md`, 에이전트 도구는 `contracts/agent-tools.md`를 따른다.
- 프로젝트(FR-030~032)는 범위 확인·근거 우선순위의 기반이라 Foundational에 둔다.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 다른 파일을 다루고 미완료 작업에 의존하지 않아 병렬로 할 수 있다.
- **[Story]**: US1~US7 (spec.md 사용자 스토리)

## Path Conventions

| 경로 | 내용 |
| --- | --- |
| `apps/api/src/modules/advisor/{domain,application,infrastructure,presentation}/` | advisor 모듈 |
| `apps/api/prisma/schema/advisor.prisma` | advisor Prisma 스키마 |
| `*.spec.ts` | API 단위 테스트, 대상 파일 옆 |
| `apps/api/test/integration/advisor.int.spec.ts`, `projects.int.spec.ts` | API 통합 테스트 |
| `apps/api/test/fixtures/advisor/` | 작은 PDF·PPTX·DOCX·각본 |
| `apps/web/src/{app,features,shared}/` | 웹 |
| `apps/web/e2e/advisor.spec.ts`, `projects.spec.ts` | E2E |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: 뼈대와 의존성

- [X] T001 [P] `advisor` 모듈 뼈대(빈 모듈·index)와 앱 모듈 등록: `apps/api/src/modules/advisor/advisor.module.ts`, `apps/api/src/modules/advisor/index.ts`, `apps/api/src/app.module.ts`
- [X] T002 [P] api 의존성과 설정(R1·R3·R4·R7)
  - `ai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, `@vercel/functions`, `unpdf`, `fflate`, `fast-xml-parser` 추가(정확한 버전 고정)
  - 설정 키: `AI_PROVIDER`(`live`·`scripted`), `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `OBJECT_STORAGE`(`supabase`·`local`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
  - Production에서 `scripted`·`local`이면 기동 거부, 키 값은 로그에 남기지 않음
  - 파일: `apps/api/package.json`, `apps/api/src/shared/config/`, `apps/api/.env.example`
- [X] T003 [P] 웹 사이드바·메시지 뼈대
  - 메시지 네임스페이스 `advisor`, `projects`
  - 사이드바 "AI 조언" 그룹(새 권고 `/advisor/new`, 내 권고 `/advisor`), 관리 메뉴 "프로젝트"(`/projects`)·"AI 설정"(`/admin/ai`)
  - 파일: `apps/web/src/messages/ko.json`, `apps/web/src/app/(shell)/nav-items.ts`, `apps/web/src/app/(shell)/sidebar.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 프로젝트·커널 변경, advisor 스키마, 포트와 테스트용 어댑터, 공통 도메인(contracts/kernel-changes.md)

**⚠️ CRITICAL**: 이 phase가 끝나기 전에는 스토리 작업을 시작하지 않는다.

### Tests

- [X] T004 [P] 정책 단위 테스트: `project.manage`는 관리자와 그 부문 아키텍트만, `ai.manage`는 관리자만. 기존 동작은 그대로: `apps/api/src/shared/authz/policy.spec.ts`
- [X] T005 [P] 항목 인용 파싱 단위 테스트(R5): `CODE@vN`, `#n`, `C-n`·`F-n`·`K-n`·`B-n`·`A-n`, 잘못된 키·영역과 안 맞는 키(PRN에 `#n` 등) 거부, 기존 `parseCitation` 회귀: `apps/api/src/modules/artifacts/domain/artifact-code.spec.ts`
- [X] T006 [P] 프로젝트 도메인 단위 테스트(R9)
  - data-model 인용: `Project.code`(형식·부문 안 고유)·`Project.name`·`Project.description`·`Project.ends_on`(시작일 이후)·`Project.status`(종료 시 새 연결 불가)
  - 산출물 규칙: ADR·REV만 프로젝트 가능, 프로젝트 부문 ∈ 산출물 부문(data-model §2)
  - 파일: `apps/api/src/modules/taxonomy/domain/project.spec.ts`, `apps/api/src/modules/artifacts/domain/artifact-project.spec.ts`
- [X] T007 [P] 가림 단위 테스트(R8): 휴대폰·일반 전화·이메일·주민·외국인등록번호(생년월일 검사)·카드(Luhn)·계좌(은행 키워드 근접) 탐지와 표지 치환, 오탐 예(날짜·버전 번호·ADR 코드)는 그대로, 종류별 개수가 `AiRequest.redactions` 키와 같음: `apps/api/src/modules/advisor/domain/redaction.spec.ts`
- [X] T008 [P] advisor 도메인 단위 테스트
  - 상태 전이: `AiRequest.status`의 허용 전이만(data-model 상태도), `awaiting_scope`는 시간 초과 대상 아님, `AiRequest.failure`는 `failed`일 때만
  - 하루 한도: KST 자정 경계, `AiSettings.daily_limit`
  - 중복 해시: `AiRequest.input_hash`가 가린 요구사항·첨부 지문·범위·대상으로만 결정됨(순서 무관)
  - 범위 우선순위(FR-032): 같은 프로젝트 → 관련 시스템 → 같은 부문 → 전사
  - 파일: `apps/api/src/modules/advisor/domain/request.spec.ts`, `apps/api/src/modules/advisor/domain/quota.spec.ts`, `apps/api/src/modules/advisor/domain/scope.spec.ts`
- [X] T009 프로젝트 통합 테스트
  - 등록·수정·종료 권한(관리자·부문 아키텍트 성공, 수행팀 403), 부문 안 코드 중복 409, `If-Match` 충돌 409
  - 영업·수행팀도 같은 부문 프로젝트 목록·상세를 읽음, 다른 부문은 목록에 없음
  - ADR·REV 생성·메타데이터 수정에 `projectCode`: 부문 불일치 422, PRN에 지정 422, 종료된 프로젝트 422, 변경 감사 전후 값
  - 목록 필터 `projectCode`(`none` 포함), 상세 응답 `project`
  - 시스템 병합 시 `ProjectSystem.system_id`가 병합 대상으로 옮겨짐
  - 파일: `apps/api/test/integration/projects.int.spec.ts`

### Implementation

- [X] T010 [P] ADR 2건(R15): ADR-0023 AI 제공자와 에이전트 실행(R1·R2·R3·R13), ADR-0024 객체 스토리지(R4), README 목록: `docs/adr/0023-ai-provider-and-agent-execution.md`, `docs/adr/0024-object-storage.md`, `docs/adr/README.md`
- [X] T011 프로젝트·커널 스키마와 마이그레이션 `0025_projects`
  - data-model 인용: `Project.*`(enum `project_status`, `(division_id, code)` 고유, `version`), `ProjectSystem.*`(복합 PK), `artifact.project_id` + `artifact_project_idx`
  - 파일: `apps/api/prisma/schema/taxonomy.prisma`, `apps/api/prisma/schema/artifacts.prisma`, `apps/api/prisma/migrations/0025_projects/migration.sql`
- [X] T012 advisor 스키마와 마이그레이션 `0026_advisor`
  - data-model §3 전 엔터티: `AiRequest`·`AiAttachment`·`AiToolCall`·`AiAdvice`·`AiDraftFinding`·`AiApplication`·`AiSettings`·`AiDivisionPolicy`
  - enum: `ai_request_kind`, `ai_request_status`, `ai_failure`, `ai_feedback`, `ai_media_type`, `ai_send_mode`, 지적 종류·처리·출처
  - 제약·인덱스: `AiToolCall.seq` 요청별 고유, `AiRequest` 인덱스 4개(data-model), `AiSettings.daily_limit` 1~200 CHECK, `AiRequest.requirement_text` 3만 자 CHECK, `AiAttachment.size_bytes` ≤ 20MB CHECK
  - `ai_settings` 기본 행 1개(data-model 기본값)를 마이그레이션에서 넣는다
  - 파일: `apps/api/prisma/schema/advisor.prisma`, `apps/api/prisma/migrations/0026_advisor/migration.sql`
- [X] T013 정책 관리 동작 `project.manage`·`ai.manage`와 `users/get-me` 권한 이름: `apps/api/src/shared/authz/actions.ts`, `apps/api/src/shared/authz/policy.ts`, `apps/api/src/modules/users/application/get-me.query.ts`
- [X] T014 프로젝트 도메인·서비스·컨트롤러(R9)
  - 도메인 규칙(T006), `ProjectService`(공개: 목록·상세·찾기·코드로 조회), 등록·수정·종료(`If-Match`), 감사 `project.created`·`project.updated`
  - 상세: 그 프로젝트의 ADR·리뷰(영업은 Progress)와 관련 시스템의 최신 평가(006 공개 조회)
  - 시스템 병합 처리에 `project_system` 이동 추가
  - 파일: `apps/api/src/modules/taxonomy/domain/project.ts`, `apps/api/src/modules/taxonomy/application/project.service.ts`, `apps/api/src/modules/taxonomy/infrastructure/prisma-project.repository.ts`, `apps/api/src/modules/taxonomy/presentation/projects.controller.ts`, `apps/api/src/modules/taxonomy/presentation/dto/project.dto.ts`, `apps/api/src/modules/taxonomy/index.ts`
- [X] T015 커널 프로젝트 연결(kernel-changes artifacts 표)
  - 생성·메타데이터 수정의 `projectCode`, 도메인 규칙 `projectAllowed`·부문 포함 검사, 감사 전후 값
  - `ListArtifactsQuery` 필터 `projectCode`(`none` 포함), 요약·상세 응답 `project: ProjectRef?`
  - 파일: `apps/api/src/modules/artifacts/domain/artifact-project.ts`, `apps/api/src/modules/artifacts/application/list-artifacts.query.ts`, `apps/api/src/modules/artifacts/application/update-metadata.handler.ts`, `apps/api/src/modules/artifacts/application/artifact-summary.ts`, `apps/api/src/modules/artifacts/presentation/dto/`
- [X] T016 [P] 항목 인용 파서 `parseItemCitation`·`formatItemCitation`과 공개 export(T005): `apps/api/src/modules/artifacts/domain/artifact-code.ts`, `apps/api/src/modules/artifacts/index.ts`
- [X] T017 [P] advisor 도메인(T007·T008)
  - `advice@1`·findings zod 스키마(data-model `AiAdvice.body`, `AiDraftFinding.*` — 제출 도구 입력용과 저장용을 나눔)
  - 상태 전이(`AiRequest.status`·`AiRequest.failure`), 한도, 입력 해시, 범위 우선순위, 가림
  - 파일: `apps/api/src/modules/advisor/domain/advice.ts`, `findings.ts`, `request.ts`, `quota.ts`, `input-hash.ts`, `scope.ts`, `redaction.ts`
- [X] T018 포트와 테스트용 어댑터(R1·R3·R4·R14)
  - 포트: `AdvisorModel`(메시지·파트·도구 정의 → 단계별 도구 호출·제출), `ObjectStorage`(서명 업로드·다운로드 URL, 읽기, 삭제), `BackgroundRunner`(작업 맡기기)
  - 어댑터: `ScriptedModel`(각본 파일: 도구 호출 순서 → 제출, 오류·시간 초과 각본 포함), `LocalStorage`(파일 시스템 + 개발 전용 업로드 경로, Production 거부), `InlineRunner`(같은 프로세스 비동기)
  - 설정값으로 어댑터를 고르는 모듈 공급자
  - 파일: `apps/api/src/modules/advisor/application/ports.ts`, `apps/api/src/modules/advisor/infrastructure/scripted-model.ts`, `apps/api/src/modules/advisor/infrastructure/local-storage.ts`, `apps/api/src/modules/advisor/infrastructure/inline-runner.ts`, `apps/api/src/modules/advisor/presentation/dev-storage.controller.ts`, `apps/api/src/modules/advisor/advisor.module.ts`
- [X] T019 advisor Prisma 저장소(요청·첨부·도구 호출·결과·지적·출처·설정·부문 정책): `apps/api/src/modules/advisor/infrastructure/prisma-advisor.repository.ts`
- [X] T020 OpenAPI 재생성(프로젝트·커널 변경)과 생성 클라이언트 갱신: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T021 프로젝트 화면(웹)
  - 목록(부문·상태 필터, 검색, 번호 페이지네이션)·상세(ADR·리뷰·평가 모음, 관련 시스템)·등록/수정 폼(`SpringDropdown`, 시스템 여러 개 선택)
  - 프로젝트 선택 드롭다운을 ADR·리뷰 작성·메타데이터 편집에 넣는다(부문에 따라 거름, "프로젝트 없음")
  - ADR·리뷰 목록 필터 "프로젝트"(없음 포함)와 목록·상세·인쇄의 프로젝트 칩
  - 파일: `apps/web/src/app/(shell)/projects/page.tsx`, `apps/web/src/app/(shell)/projects/[id]/page.tsx`, `apps/web/src/features/projects/`, `apps/web/src/features/adrs/adr-editor.tsx`, `apps/web/src/features/reviews/review-editor.tsx`, `apps/web/src/features/adrs/adr-list.tsx`, `apps/web/src/features/reviews/review-list.tsx`, `apps/web/src/messages/ko.json`
- [X] T022 [P] 프로젝트 시연 데이터 `seed:projects demo`(금융 부문 2개, 관련 시스템·기존 시연 ADR·리뷰 연결, 운영 거부 없음·멱등): `apps/api/scripts/seed-projects.ts`, `apps/api/package.json`
- [X] T023 회귀: 002~006 단위·통합·E2E(ADR·리뷰 작성 화면 프로젝트 칸 포함)

**Checkpoint**: 프로젝트로 ADR·리뷰를 묶어 볼 수 있고, advisor 스키마·포트가 준비됐다.

---

## Phase 3: User Story 1 - 요구사항을 넣고 근거가 붙은 아키텍처 권고를 받는다 (Priority: P1) 🎯 MVP

**Goal**: 텍스트 요구사항으로 범위 확인 → 에이전트 조사 → 다섯 구역 권고를 비동기로 받는다(첨부는 Phase 6).

**Independent Test**: 각본 모델로 "정산 배치 리눅스" 요구사항을 범위 없이 요청 → 범위 제안 확인 → 결과에 CentOS "피해야 함·기준선"(`BSL-…#n`)과 Rocky Linux "권장"이 나오고 인용이 그 버전으로 열린다.

### Tests for User Story 1

- [X] T024 [P] [US1] 에이전트 실행기 단위 테스트(R2, 각본 모델 가짜 저장소): 범위 확인 단계는 범위 도구만 허용, 범위가 주어지면 건너뜀, 도구 30회·120초 한도 → 제출만 허용한 마지막 단계와 `AiRequest.limit_reached`, 제출 없음·스키마 실패 → 한 번 되돌려 보내고 다시 실패면 `AiRequest.failure = invalid_output`, 도구 오류는 에이전트에 오류로 돌려주고 호출 수에 포함: `apps/api/src/modules/advisor/application/agent-runner.spec.ts`
- [X] T025 [P] [US1] 기술 판정 후처리 단위 테스트(FR-003): AI "권장" + 기준선 금지 → `basis=baseline`·`conflict=true`, 기준선에 없는 기술 → `basis=ai_opinion`, 기한 지난 퇴출 예정 → avoid 쪽 판정: `apps/api/src/modules/advisor/application/technology-review.spec.ts`
- [X] T026 [US1] 통합 테스트(US1): `apps/api/test/integration/advisor.int.spec.ts`
  - 범위 없이 요청 → 202 → `awaiting_scope`와 `proposedScope` → 범위 확인 → `completed`, 결과 다섯 구역
  - 범위를 주면 범위 확인 없이 `researching`
  - `requirement` 빈 값·3만 자 초과 422(`AiRequest.requirement_text`), 종료된 프로젝트 422
  - 같은 입력 10분 안 → 200 `reused`, 다시 생성 → 새 요청 `regenerate_of`
  - 21번째 요청 429 `ai-quota-exceeded`(data.resetsAt)
  - `running`인데 `AiRequest.last_progress_at` 5분 경과 → 조회 시 `failed(timeout)`
  - 대상 프로젝트를 주면 도구 검색 결과가 같은 프로젝트 → 같은 부문 순, 결과 주장에 `scope`
  - 기준선 금지 기술 "권장" 각본 → `conflict=true`(SC-005)
  - 다른 사람의 요청 상세 404, `awaiting_scope` 취소 204

### Implementation for User Story 1

- [X] T027 [P] [US1] 영역별 산출물 요약기(R6): 승인본을 도구 출력 모양으로 줄인다. PRN(원칙·근거·함의), BSL(항목 `#n`), ADR(배경·대안·결정·결과·예외·대상 시스템), REV(체크리스트 `C-n`·지적 `F-n`, 영업은 Progress), CMP(`K-n`·`B-n`·등급, 영업은 Progress). 항목 키 목록도 돌려준다(인용 검증에서 재사용). 각 영역 공개 조회만 쓴다: `apps/api/src/modules/advisor/application/artifact-digest.ts`
- [X] T028 [US1] 조사 도구(contracts/agent-tools.md 표 전부, 제출 도구 `submit_findings` 제외)
  - 요청자 `Subject`로 실행, 승인본만, 20건·12KB 자르기와 `AiToolCall.truncated`
  - 호출마다 `AiToolCall`(`tool`·`args`·`returned_citations`·`duration_ms`·`error`) 기록, `AiRequest.tool_call_count`·`AiRequest.last_progress_at` 갱신
  - `check_technologies`는 `BaselineConformance` 결과 그대로
  - 파일: `apps/api/src/modules/advisor/infrastructure/tools/` (`list-divisions.ts`, `find-projects.ts`, `propose-scope.ts`, `search-artifacts.ts`, `get-artifact.ts`, `get-project.ts`, `get-system.ts`, `check-technologies.ts`, `submit-advice.ts`, `registry.ts`)
- [X] T029 [P] [US1] 프롬프트(R13, agent-tools "프롬프트 골격"): 범위 확인·권고 시스템 프롬프트와 버전 문자열(`AiRequest.prompt_version`), 데이터 블록 형식: `apps/api/src/modules/advisor/infrastructure/prompts/scoping.md`, `advice.md`, `apps/api/src/modules/advisor/infrastructure/prompts/index.ts`
- [X] T030 [US1] 에이전트 실행기(T024): 2단계 루프, 한도, 제출 검증·한 번 되돌림, 단계별 상태 전이(`AiRequest.status`)와 `AiRequest.grounds_as_of`·`started_at`·`finished_at` 기록: `apps/api/src/modules/advisor/application/agent-runner.ts`
- [X] T031 [US1] 기술 판정 후처리(T025): 제출된 technologies 구역의 기술을 `BaselineConformance`로 다시 판정해 `basis`·`baselineVerdict`·`conflict` 채움: `apps/api/src/modules/advisor/application/technology-review.ts`
- [X] T032 [US1] 요청 서비스
  - 생성: 입력 검증(`AiRequest.requirement_text`·`AiRequest.areas`), 가림 적용 후 저장(`AiRequest.redactions`), 하루 한도(`AiSettings.daily_limit`), 중복(`AiRequest.input_hash`), 백그라운드 시작
  - 범위 확인·취소·다시 생성(`AiRequest.regenerate_of`)
  - 결과 저장: `AiAdvice.body`(인용 검증은 US2에서 끼움 — 그 전까지는 `seen` 검사만)
  - 상세·폴링 조회: 진행 요약(도구 수·살펴본 수·최근 도구), 읽을 때 시간 초과 처리
  - 파일: `apps/api/src/modules/advisor/application/request.service.ts`, `apps/api/src/modules/advisor/application/request.queries.ts`
- [X] T033 [US1] 컨트롤러·DTO·문제 유형(`ai-quota-exceeded`·`ai-disabled`·`ai-unavailable`·`scope-required`), OpenAPI 재생성: `apps/api/src/modules/advisor/presentation/advisor.controller.ts`, `apps/api/src/modules/advisor/presentation/dto/`, `apps/api/src/shared/problem/`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T034 [P] [US1] 완료·범위 확인 알림 `advisor.completed`·`advisor.scope_needed`(앱 안 알림, `InboxService.notify`): `apps/api/src/modules/advisor/application/request-notifier.ts`, `apps/web/src/messages/ko.json`
- [X] T035 [US1] 새 권고 화면: 요구사항 입력(남은 글자 수), 부문·프로젝트·시스템·영역 선택(비워 두면 "AI가 범위를 제안합니다" 안내), 오늘 남은 횟수: `apps/web/src/app/(shell)/advisor/new/page.tsx`, `apps/web/src/features/advisor/request-form.tsx`
- [X] T036 [US1] 요청 화면(진행·범위 확인·결과)
  - 진행: 2초 폴링, 단계 표시(`aria-live`), 살펴본 산출물이 궤도에 떠오르는 조사 그래픽
  - 범위 확인 카드: 제안 부문·프로젝트(또는 새 프로젝트 이름)·이유, 고쳐서 확인·취소
  - 결과: 요약, 다섯 구역 번호 목록(편집형 타이포그래피), 확신도·기준선 근거/AI 의견·충돌을 글자로, 인용 칩 → 오른쪽 서랍 미리보기, 근거 없음 구분, 다시 생성, 한도 도달 표시
  - 실패: 사유와 다시 시도
  - 파일: `apps/web/src/app/(shell)/advisor/[id]/page.tsx`, `apps/web/src/features/advisor/request-progress.tsx`, `scope-confirm.tsx`, `advice-view.tsx`, `claim-item.tsx`, `citation-drawer.tsx`, `apps/web/src/shared/ui/citation-chip.tsx`

**Checkpoint**: 텍스트 요구사항으로 근거가 붙은 권고를 받는다(각본 모델).

---

## Phase 4: User Story 2 - 모든 주장이 실제로 볼 수 있는 근거와 연결된다 (Priority: P1)

**Goal**: AI가 낸 모든 인용을 시스템이 검증해 지어낸·권한 밖·미조회 인용을 걸러 낸다(R5).

**Independent Test**: 각본 모델이 `BSL-TA-9999@v1 #1`과 요청자가 못 보는 초안 ADR을 인용하면 두 인용이 화면에서 빠지고 해당 주장이 "근거 없음", 머리에 제거 2건.

### Tests for User Story 2

- [X] T037 [P] [US2] 인용 판정 단위 테스트(가짜 조회): 형식 오류·`not_retrieved`·없음/권한 없음 같은 사유·승인 아님·항목 키 없음 → removed, 현재 승인 버전 아님 → superseded(`currentVersionNo`), `grounded`, 확인률·제거 수(`AiAdvice.citation_total`·`AiAdvice.citation_verified`·`AiAdvice.citation_removed`): `apps/api/src/modules/advisor/application/citation-verifier.spec.ts`
- [X] T038 [US2] 통합 테스트(US2): 위 사유별 각본 → 응답에 removed ref 없음·개수만, 감사·관리자 조사 기록에는 사유, 검증된 근거 0개 → `noVerifiedGrounds`, 완료 뒤 근거 개정 승인 → 다시 열면 `changedSince`, SC-002(링크 인용 100% 열림): `apps/api/test/integration/advisor.int.spec.ts`

### Implementation for User Story 2

- [X] T039 [US2] 인용 검증기(R5): `seen`(요청의 `AiToolCall.returned_citations` 합집합) 검사 → 요청자 권한 재조회 → 승인 시점·현재 승인 → 항목 키(T027 항목 목록). 결과 저장 직전 요청 서비스에 연결: `apps/api/src/modules/advisor/application/citation-verifier.ts`, `apps/api/src/modules/advisor/application/request.service.ts`
- [X] T040 [US2] 상세 응답: removed는 `removedCount`로만, 근거 변경(`changedSince`) 계산, 요청자 아닌 감사 권한자에게만 제거 사유: `apps/api/src/modules/advisor/application/request.queries.ts`, `apps/api/src/modules/advisor/presentation/dto/`
- [X] T041 [US2] 웹: 결과 머리 근거 확인률 원형 다이얼·제거 수, "현재 승인 v{n} 있음" 배지, 근거 바뀜 표시, "검증된 근거 없음" 상태와 다시 시도 안내: `apps/web/src/features/advisor/advice-header.tsx`, `apps/web/src/features/advisor/claim-item.tsx`

**Checkpoint**: 화면에 링크로 보이는 인용은 모두 실제로 열린다.

---

## Phase 5: User Story 3 - 볼 수 있는 데이터만 외부 AI로 보낸다 (Priority: P1)

**Goal**: 권한·부문 전송 정책·가림·감사로 외부 전송을 통제한다.

**Independent Test**: 금융 영업 사용자가 요청하면 도구 결과에 리뷰 응답·지적·판정 의견이 0건이고, 감사 기록에서 보낸 근거 목록이 재구성된다.

### Tests for User Story 3

- [X] T042 [US3] 통합 테스트(US3): `apps/api/test/integration/advisor.int.spec.ts`
  - 영업: 도구 결과(`AiToolCall`)·결과 화면에 REV 응답·지적·CMP 판정 의견 0건, 결과 수준만(SC-003)
  - 부문 전송 끔(`AiDivisionPolicy.external_transfer`) → 그 부문 산출물 없음, `AiRequest.excluded_by_policy` > 0, 전사 공통 산출물은 그대로
  - 개인정보 든 요구사항 → 저장된 `AiRequest.requirement_text`에 원문 없음, 가림 개수 응답
  - 감사 `advisor.requested`·`advisor.completed`에 요구사항 원문 없음, 조사 기록으로 보낸 인용 100% 재구성(SC-004)
  - 주입 문장 + 권한 밖 인용 각본 → 화면 0건(R13)
  - 요청자 부문 권한 회수 → 본인 열람 404, 감사자는 열람
  - 조사 기록 API: 요청자·`audit.read`만

### Implementation for User Story 3

- [X] T043 [US3] 전송 정책(R6): 도구 출력 직전 꺼진 부문 산출물 제거·개수(`AiToolCall.excluded_by_policy`, `AiRequest.excluded_by_policy`), 부문 정책 조회 캐시는 요청 단위: `apps/api/src/modules/advisor/application/transfer-policy.ts`, `apps/api/src/modules/advisor/infrastructure/tools/registry.ts`
- [X] T044 [US3] 감사(kernel-changes audit 표): `advisor.requested`·`advisor.completed`·`advisor.failed`, 조사 기록 API `GET /advisor/requests/{id}/trace`, 열람 권한(요청자의 현재 부문 읽기 권한 재확인 또는 `audit.read`): `apps/api/src/modules/advisor/application/request.service.ts`, `apps/api/src/modules/advisor/application/request.queries.ts`, `apps/api/src/modules/advisor/presentation/advisor.controller.ts`
- [X] T045 [US3] 웹: 가림 개수 안내, "정책으로 제외한 근거 n건", 조사 기록 보기(요청자·감사자), 감사 화면 `advisor.*` 줄 → 요청 상세: `apps/web/src/features/advisor/trace-view.tsx`, `apps/web/src/features/advisor/advice-header.tsx`, `apps/web/src/features/audit/`

**Checkpoint**: P1 세 스토리 완료 — 각본 모델로 안전한 권고가 끝까지 돈다.

---

## Phase 6: User Story 1 (계속) - 첨부·멀티모달과 실제 제공자 (Priority: P1)

**Goal**: PDF·Word·PowerPoint·이미지 첨부(R4·R7)와 실제 Claude(대체 Gemini) 실행(R1·R3).

**Independent Test**: 구성도 그림이 든 PPTX를 올려 권고를 요청하면 그림 확인 대화상자 → 결과 주장에 "자료 p.N". 실제 Claude 스모크가 2분 안에 완료.

### Tests

- [X] T046 [P] [US1] 추출기 단위 테스트(고정 파일): PPTX 슬라이드별 텍스트(도형 안 글)·내장 그림·슬라이드 수, DOCX 단락·그림, PDF 텍스트·쪽 수, 암호 걸린 파일·손상 파일 탐지, 매직 바이트로 형식 확인(`AiAttachment.media_type`): `apps/api/src/modules/advisor/infrastructure/extractors/extractors.spec.ts`, `apps/api/test/fixtures/advisor/`
- [X] T047 [US1] 통합 테스트(첨부·제공자): `apps/api/test/integration/advisor.int.spec.ts`
  - 업로드 준비 → 로컬 업로드 → 확인: 형식·크기(`AiAttachment.size_bytes`)·쪽 수(`AiAttachment.page_count` ≤ 100)·암호 거부 422 `attachment-rejected`, 요청당 5개 초과 422
  - 그림 있음(`AiAttachment.has_images`)인데 `AiAttachment.confirmed_unmasked=false` → 422, PDF 개인정보 → `AiAttachment.send_mode` 선택 필요
  - `masked_text` 모드는 원본 파트를 보내지 않음(각본 모델이 받은 파트로 확인)
  - 결과 `sourceRefs` 쪽 범위 밖 → 제거
  - 원본 내려받기: 업로더·`audit.read`만, 나머지 404
  - 요청에 연결 안 된 업로드는 24시간 뒤 다음 업로드 때 정리
  - 기본 제공자 오류 각본 → 대체 제공자로 완료(`AiRequest.fallback_used`, `AiRequest.provider`), 대체 없음 → `failed(provider_error)`
  - 감사 `advisor.requested`에 첨부 이름·크기·지문(`AiAttachment.sha256`)

### Implementation

- [X] T048 [P] [US1] 추출기(R7): PDF(`unpdf` 텍스트·쪽 수·암호), PPTX·DOCX(`fflate`+`fast-xml-parser` 텍스트·내장 png/jpg·슬라이드 번호), 형식 판별: `apps/api/src/modules/advisor/infrastructure/extractors/pdf.ts`, `pptx.ts`, `docx.ts`, `detect.ts`
- [X] T049 [US1] 첨부 서비스·컨트롤러
  - 업로드 준비(서명 URL)·확인(검사·`AiAttachment.text_redactions`·`AiAttachment.status`·`AiAttachment.reject_reason`)·내려받기(302 서명 URL 5분)·미연결 정리
  - 요청 생성 시 `AttachmentUse`(전송 방식·확인) 검증과 연결, `AiAttachment.file_name` 200자
  - 파일: `apps/api/src/modules/advisor/application/attachments.service.ts`, `apps/api/src/modules/advisor/presentation/attachments.controller.ts`
- [X] T050 [P] [US1] Supabase Storage 어댑터(R4, REST `fetch`, 비공개 버킷 `advisor-attachments`): `apps/api/src/modules/advisor/infrastructure/supabase-storage.ts`
- [X] T051 [US1] 모델 입력 파트 구성: PDF·이미지 원본 파트, PPTX·DOCX 슬라이드별 텍스트(가림)+그림 파트, `[파일명 p.N]` 머리표, 결과 `sourceRefs` 검증: `apps/api/src/modules/advisor/application/input-parts.ts`, `apps/api/src/modules/advisor/application/agent-runner.ts`
- [X] T052 [US1] 실제 제공자(R1·R3)
  - AI SDK 어댑터: 설정(`AiSettings.primary_provider`·`AiSettings.primary_model`·`AiSettings.fallback_provider`·`AiSettings.fallback_model`)으로 Claude·Gemini 선택, 실패 시 대체 한 번, 실제 응답 제공자·모델 기록
  - `VercelRunner`(`waitUntil`), api 함수 `maxDuration` 300
  - 파일: `apps/api/src/modules/advisor/infrastructure/ai-sdk-model.ts`, `apps/api/src/modules/advisor/infrastructure/vercel-runner.ts`, `apps/api/vercel.json`
- [X] T053 [P] [US1] 스모크 스크립트 `advisor:smoke`(키 있을 때만, 고정 요구사항 3개 → 상태·확인률·소요 출력, CI 제외): `apps/api/scripts/advisor-smoke.ts`, `apps/api/package.json`
- [X] T054 [US1] 웹 첨부: 끌어 놓기·파일 고르기, 서명 URL로 직접 PUT(진행률), 확인 결과(쪽 수·거부 사유), 그림 원본 전송 확인 대화상자, PDF 전송 방식 선택, "도형 구성도는 PDF로" 안내, 결과의 "자료 p.N" 표시·원본 열기: `apps/web/src/features/advisor/attachment-picker.tsx`, `attachment-confirm-dialog.tsx`, `request-form.tsx`, `claim-item.tsx`

**Checkpoint**: P1 MVP 완성 — 파일까지 넣어 실제 Claude 권고를 받는다.

---

## Phase 7: User Story 4 - 리뷰·ADR 초안을 AI로 점검한다 (Priority: P2)

**Goal**: 초안 작성자가 결재 전에 AI 점검 지적을 받고 근거를 추가하거나 무시한다(R10).

**Independent Test**: CentOS를 쓰고 기준선 근거가 없는 리뷰 초안에서 AI 점검 → "기준선 어긋남"(시스템)·"빠진 근거" 지적 → 근거 추가 → 초안 근거에 들어가고 지적이 "반영".

### Tests for User Story 4

- [X] T055 [US4] 통합 테스트(US4): `apps/api/test/integration/advisor.int.spec.ts`
  - 편집 권한 없는 사용자의 점검 403, 대상이 draft가 아니면 422
  - 기준선 어긋남은 `AiDraftFinding.source=system`으로 AI 응답과 무관하게 나옴
  - 지적 저장(`AiDraftFinding.category`·`AiDraftFinding.location`·`AiDraftFinding.message` 800자), `suggested_ground`는 verified만
  - 무시(`AiDraftFinding.resolution`), 마지막 점검 API는 초안을 볼 수 있는 사람만, 남은 지적 수
  - 지적이 남아도 검토·결재 요청은 막히지 않음

### Implementation for User Story 4

- [X] T056 [US4] 초안 입력(`<draft>` 블록)과 시스템 사실(`BaselineConformance` 결과), 제출 도구 `submit_findings`, 지적 저장과 인용 검증 재사용: `apps/api/src/modules/advisor/application/draft-check.ts`, `apps/api/src/modules/advisor/infrastructure/tools/submit-findings.ts`, `apps/api/src/modules/advisor/infrastructure/prompts/draft-check.md`
- [X] T057 [US4] 지적 처리·마지막 점검 API와 OpenAPI 재생성: `apps/api/src/modules/advisor/presentation/advisor.controller.ts`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [X] T058 [US4] 웹 AI 점검 패널(종류별 지적·위치로 이동·근거 추가(기존 근거 추가 API `If-Match` → 출처 기록)·무시·마지막 점검)과 ADR·리뷰 편집 페이지의 `aiCheck` slot 연결(feature 간 import 없이 app 계층에서): `apps/web/src/features/advisor/ai-check-panel.tsx`, `apps/web/src/features/adrs/adr-editor.tsx`, `apps/web/src/features/reviews/review-editor.tsx`, `apps/web/src/app/(shell)/adrs/`, `apps/web/src/app/(shell)/reviews/`

**Checkpoint**: 초안 단계에서 내용 수준 누락을 잡는다.

---

## Phase 8: User Story 5 - 권고를 사람이 확인해 공식 기록의 초안으로 옮긴다 (Priority: P2)

**Goal**: 권고 → ADR 초안 만들기·근거 넣기, 출처 표시(R10, FR-017~019).

**Independent Test**: 권고의 참고 결정·기술 권고를 골라 ADR 초안 만들기 → 미리보기 → 확인해야 초안 생성, 이력에 "AI 제안으로 추가(AI-…)".

### Tests for User Story 5

- [X] T059 [US5] 통합 테스트(US5): 미리보기는 아무것도 만들지 않음, 만들기는 004 생성 규칙·권한(권한 없으면 403), 근거는 verified 인용만, `AiApplication`(`action=adr_draft_created`)·감사 `advisor.applied`, `ground_added` 기록은 권고에 verified로 없는 인용·대상 초안에 실제로 없는 근거면 422, 지적 seq를 주면 `applied`, 산출물 이력에 출처 줄: `apps/api/test/integration/advisor.int.spec.ts`

### Implementation for User Story 5

- [X] T060 [US5] decisions 공개 서비스 `AdrDrafts.createFromProposal`(004 초안 생성과 같은 검증·번호·권한, 근거 `grounds` 참조 추가, 결정은 "제안"으로): `apps/api/src/modules/decisions/application/adr-drafts.ts`, `apps/api/src/modules/decisions/index.ts`
- [X] T061 [US5] 출처 서비스: 미리보기 생성(권고 항목 키 → 제목·배경·대안·결정 후보·근거, 결정적), 만들기, `ground_added` 기록 검증(`AiApplication.*`), 엔드포인트 3개, OpenAPI 재생성: `apps/api/src/modules/advisor/application/applications.service.ts`, `apps/api/src/modules/advisor/presentation/advisor.controller.ts`
- [X] T062 [US5] 산출물 버전 이력의 출처 줄(kernel-changes artifacts 표 "이력 표시"): `apps/api/src/modules/artifacts/application/`, `apps/web/src/features/artifacts/`
- [X] T063 [US5] 웹: 권고 항목 고르기 → ADR 초안 미리보기 대화상자(고칠 수 있음) → 확인, "근거로 넣기"(내가 편집할 수 있는 리뷰·ADR 초안 고르기): `apps/web/src/features/advisor/adr-draft-dialog.tsx`, `apps/web/src/features/advisor/add-ground-dialog.tsx`

**Checkpoint**: 권고가 사람 확인을 거쳐 공식 초안으로 이어진다.

---

## Phase 9: User Story 6 - 권고 품질을 평가하고 이력을 본다 (Priority: P2)

**Goal**: 내 권고 이력·평가·품질 지표(FR-020~022).

**Independent Test**: 권고 10건 중 7건 "도움됨" → AI 현황 만족도 70%와 확인률이 보이고 원문은 안 보인다.

### Tests for User Story 6

- [X] T064 [US6] 통합 테스트(US6): 이력은 본인 것만(필터 종류·상태·평가·검색), `requesterId`는 `audit.read`만, 평가 남기기·고치기(`AiRequest.feedback`·`AiRequest.feedback_comment` 500자, 요청자만), 지표(요청 수·제공자별 실패율·대체율·확인률·만족도·전환율)에 원문 없음, 아키텍트·관리자만: `apps/api/test/integration/advisor.int.spec.ts`

### Implementation for User Story 6

- [X] T065 [US6] 이력 목록·평가·지표 쿼리와 엔드포인트(지표는 `ai_request`·`ai_advice`·`ai_application` 집계, 집계 테이블 없음), OpenAPI 재생성: `apps/api/src/modules/advisor/application/request.queries.ts`, `apps/api/src/modules/advisor/application/metrics.ts`, `apps/api/src/modules/advisor/presentation/`
- [X] T066 [US6] 웹: 내 권고 목록(투명 표·필터·번호 페이지네이션·오늘 사용 수), 결과 화면 평가 단추·의견, 관리 AI 현황 탭(기간 선택, 일별 요청·확인률 차트): `apps/web/src/app/(shell)/advisor/page.tsx`, `apps/web/src/features/advisor/request-list.tsx`, `feedback.tsx`, `metrics-view.tsx`

**Checkpoint**: 품질을 측정하며 운영한다.

---

## Phase 10: User Story 7 - 관리자가 AI 사용과 전송 정책을 정한다 (Priority: P3)

**Goal**: 기능 사용·제공자·모델·한도·부문 전송 설정(FR-023~026).

**Independent Test**: AI 기능을 끄면 모든 화면에서 권고·점검 버튼이 사라지고 API가 503, 기존 권고는 읽힌다.

### Tests for User Story 7

- [X] T067 [US7] 통합 테스트(US7): 설정 조회·변경(`If-Match` 409), 관리자 외 403, 키 없는 제공자 지정 422, `AiSettings.daily_limit` 범위, 끄면 새 요청·첨부 503 `ai-disabled`이고 기존 요청 조회는 됨, 부문 정책 변경이 다음 요청부터 적용, 감사 `advisor.settings_updated` 전후 값(키 없음): `apps/api/test/integration/advisor.int.spec.ts`

### Implementation for User Story 7

- [X] T068 [US7] 설정 서비스·컨트롤러(`AiSettings.*`, `AiDivisionPolicy.*`, `configuredProviders`는 환경 변수 존재로), `users/get-me`에 AI 사용 가능 여부: `apps/api/src/modules/advisor/application/settings.service.ts`, `apps/api/src/modules/advisor/presentation/admin-ai.controller.ts`, `apps/api/src/modules/users/application/get-me.query.ts`
- [X] T069 [US7] 웹 AI 설정 화면(사용 토글, 제공자·모델 `SpringDropdown`, 하루 한도, 부문별 전송 토글, 충돌 대화상자)과 기능 꺼짐 시 메뉴·버튼 숨김: `apps/web/src/app/(shell)/admin/ai/page.tsx`, `apps/web/src/features/advisor/settings-form.tsx`, `apps/web/src/app/(shell)/nav-items.ts`

**Checkpoint**: 운영 통제 수단이 갖춰졌다.

---

## Phase 11: Polish & Cross-Cutting Concerns

- [X] T070 AI 권고 E2E(헌장 IV, 각본 모델)
  - 흐름: 수행팀이 요구사항 입력(범위 비움) → 범위 확인 → 진행 → 권고(인용 칩 서랍) → ADR 초안 만들기; 리뷰 초안 AI 점검 → 근거 추가; 영업은 결과 수준 근거만; 관리자가 기능 끔 → 버튼 사라짐
  - axe 라이트·다크
  - 파일: `apps/web/e2e/advisor.spec.ts`
- [X] T071 [P] 프로젝트 E2E: 등록 → ADR 작성에서 선택 → 목록 필터·상세 모음, axe: `apps/web/e2e/projects.spec.ts`
- [X] T072 [P] 접근성 E2E 셸 목록에 `/advisor`, `/advisor/new`, `/projects`, `/admin/ai` 추가: `apps/web/e2e/a11y.spec.ts`
- [X] T073 [P] 헤더 이미지 키(advisor, advisorNew, advisorDetail, projects, projectDetail, adminAi)와 홈 화면 "AI 조언" 진입점: `apps/web/src/shared/ui/hero-images.ts`, `apps/web/src/app/(shell)/page.tsx`
- [X] T074 성능 기록(quickstart "성능 기록": 스모크 10회 p50·p95·도구 호출 수, 30슬라이드 PPTX 추출 시간, 프로젝트 필터 목록 2초): `specs/007-ai-architecture-advisor/quickstart.md`
- [X] T075 운영 반영
  - 운영 DB에 `0025`·`0026` 적용, `prisma migrate diff`로 차이 없음 확인
  - Vercel 환경 변수(`ANTHROPIC_API_KEY`, `AI_PROVIDER=live`, `OBJECT_STORAGE=supabase`, Supabase 키), 비공개 버킷 생성, 배포
  - quickstart에 기록
  - 파일: `specs/007-ai-architecture-advisor/quickstart.md`
- [X] T076 전체 회귀(단위·통합·E2E): 002~007
- [ ] T077 quickstart 수동 확인 1~9(실제 Claude, 사용자 작업): `specs/007-ai-architecture-advisor/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → US1(3) → US2(4) → US3(5) → US1 첨부·실제 제공자(6) → US4·US5·US6·US7 → Polish
- 스토리 사이의 의존
  - US2는 US1의 결과 저장 경로에 검증기를 끼운다.
  - US3의 전송 정책은 US1의 도구 레지스트리에 끼운다.
  - Phase 6(첨부·실제 제공자)은 US2·US3의 검증·통제가 들어간 뒤에 한다. 실제 외부 전송은 통제가 갖춰진 다음이어야 한다.
  - US4는 US1 도구·US2 검증을 재사용한다. US5의 "근거 추가 출처 기록"은 US4 패널이 쓴다 — US4 패널은 출처 기록 API가 없으면 근거 추가까지만 하고, US5 뒤 연결한다.
  - US6·US7은 US1 뒤 아무 때나 할 수 있다(US7 설정 기본값은 마이그레이션 행으로 대신함).

### Within Each User Story

- 테스트 먼저(실패 확인) → 도메인 → 서비스 → 컨트롤러 → OpenAPI 재생성 → 웹

### Parallel Opportunities

- Foundational 테스트 T004~T008은 서로 다른 파일이라 함께 쓴다. T010(ADR 문서)·T016(파서)·T017(도메인)·T022(시드)도 병렬.
- US1: T024·T025 테스트, T027 요약기·T029 프롬프트를 함께. 웹(T035·T036)은 T033 OpenAPI 재생성 뒤 백엔드 알림(T034)과 병렬.
- Phase 6: T046 추출기 테스트·T048 추출기·T050 Supabase 어댑터·T053 스모크는 서로 독립.
- 통합 테스트는 `advisor.int.spec.ts` 한 파일에 describe를 나눠 쓰므로 스토리 안에서는 순서대로 한다.
- US6·US7은 서로 다른 화면·서비스라 병렬로 할 수 있다.

## Parallel Example: User Story 1

```text
T024 agent-runner.spec ┐
T025 technology-review.spec ├─ 함께
T027 artifact-digest        │
T029 prompts                ┘
→ T028 tools → T030 runner → T031 후처리 → T032 서비스 → T033 컨트롤러·openapi → T034·T035·T036(병렬)
```

## Parallel Example: Foundational

```text
T004·T005·T006·T007·T008 테스트(병렬), T010 ADR 문서(병렬)
T011 0025 → T013 정책 → T014 프로젝트 → T015 커널 연결 → T020 openapi → T021 웹 → T023 회귀
T012 0026 → T017 도메인 → T018 포트·어댑터 → T019 저장소
T016 파서, T022 시드(병렬)
```

## Implementation Strategy

### MVP First

1. Setup + Foundational: 프로젝트·커널·advisor 스키마·포트, 회귀 확인
2. US1 → US2 → US3: 각본 모델로 안전한 권고 흐름 완성(검증·통제 포함)
3. Phase 6: 첨부·실제 Claude — 여기까지가 P1 MVP(체크포인트 Phase 6)

### Incremental Delivery

- 스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다(사용자 커밋 규칙).
- 마이그레이션이 든 단계(Foundational `0025`·`0026`)는 운영 DB 적용을 확인한 뒤에만 `main`에 push한다.
- 실제 제공자(T052)는 운영에서 `AI_PROVIDER=live`와 키가 설정되기 전까지 꺼진 채로 배포해도 된다(설정 `enabled`).
- 이후 순서: US4(초안 점검) → US5(공식 기록 반영) → US6(이력·품질) → US7(운영 설정) → Polish.
