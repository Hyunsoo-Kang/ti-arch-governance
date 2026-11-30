---
description: "아키텍처 컴플라이언스 평가 구현 작업 목록"
---

# Tasks: 아키텍처 컴플라이언스 평가 (Architecture Compliance)

**Input**: `specs/006-architecture-compliance/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 도메인 규칙(점수 계산 포함): 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패 포함)
- 컴플라이언스 평가(헌장 IV 명시): E2E + axe(라이트·다크). E2E는 `e2e:isolated`로 돌리고 실제 메일·문자를 보내지 않는다(capture).
- 002 원칙·003 기준선·004 ADR·005 리뷰의 단위·통합·E2E는 회귀로 계속 통과해야 한다. 검토 공통 훅·정책·커널 참조 종류가 바뀌기 때문이다.

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별로 phase를 나눈다.

- 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다.
- 근거는 `research.md`의 C 번호로 적는다.
- 커널·공통 변경은 `contracts/kernel-changes.md`를 따른다.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 다른 파일을 다루고 미완료 작업에 의존하지 않아 병렬로 할 수 있다.
- **[Story]**: US1~US10 (spec.md 사용자 스토리)

## Path Conventions

| 경로 | 내용 |
| --- | --- |
| `apps/api/src/modules/compliance/{domain,application,infrastructure,presentation}/` | 컴플라이언스 모듈 |
| `apps/api/prisma/schema/compliance.prisma` | 컴플라이언스 Prisma 스키마 |
| `*.spec.ts` | API 단위 테스트, 대상 파일 옆 |
| `apps/api/test/integration/compliance.int.spec.ts` | API 통합 테스트 |
| `apps/web/src/{app,features,shared}/` | 웹 |
| `apps/web/e2e/compliance.spec.ts` | E2E |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: 뼈대

- [ ] T001 [P] `compliance` 모듈 뼈대(빈 모듈·index)와 앱 모듈 등록: `apps/api/src/modules/compliance/compliance.module.ts`, `apps/api/src/modules/compliance/index.ts`, `apps/api/src/app.module.ts`
- [ ] T002 [P] 웹 사이드바·메시지 뼈대
  - 메시지 네임스페이스 `compliance`
  - 사이드바 "컴플라이언스" 그룹(현황판 `/compliance`, 평가 `/compliance/assessments`, 회차 `/compliance/campaigns`)
  - 관리 메뉴 "평가표"
  - 회차 화면 주 버튼 "새 회차"(권한 `compliance.campaign.manage`)
  - 파일: `apps/web/src/messages/ko.json`, `apps/web/src/app/(shell)/nav-items.ts`, `apps/web/src/app/(shell)/sidebar.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 모든 스토리가 기대는 커널·검토 공통·정책 변경, 기준 데이터 테이블, 다른 모듈의 공개 조회 서비스(contracts/kernel-changes.md)

**⚠️ CRITICAL**: 이 phase가 끝나기 전에는 스토리 작업을 시작하지 않는다.

### Tests

- [ ] T003 [P] 정책 단위 테스트(C15)
  - 그 부문에서 영업 역할만 가진 사용자는 CMP를 읽을 수 없다.
  - 같은 부문 수행팀·아키텍트·감사자는 읽는다.
  - 영업이면서 아키텍트인 사용자는 읽는다.
  - REV 규칙은 그대로다.
  - 파일: `apps/api/src/shared/authz/policy.spec.ts`
- [ ] T004 [P] 검토 전이 단위 테스트: `in_review → waived` 허용, `draft → waived` 거부(C10): `apps/api/src/modules/reviews/domain/reviewed-transition.spec.ts`
- [ ] T005 [P] 평가표 도메인 단위 테스트
  - 항목 번호 `K-n`: 1~50개, 지운 번호를 다시 쓰지 않는다.
  - 근거는 승인 버전만 받는다. 원칙은 itemNo 없음, 기준선은 itemNo 선택.
  - 기준값 500~1000
  - 결재선 1~5단계, order 1..n
  - 평가표 이름 고유
  - data-model 인용: `ComplianceTemplate.name`·`ComplianceTemplate.nextItemNo`·`ComplianceTemplateVersion.items`·`ComplianceTemplateVersion.passThreshold`·`ComplianceApprovalLineVersion.stages`
  - 파일: `apps/api/src/modules/compliance/domain/templates.spec.ts`
- [ ] T006 [P] 통합 테스트(커널·공통 변경)
  - 가짜 프로필로 검토 공통 훅을 확인한다.
    - `approvedStatus`가 `waived`를 주면 승인 상태가 waived다(`APPROVING_STATUSES`로 승인 효력).
    - `excludedReviewers`의 사용자는 단계 후보에서 빠지고, 요청하면 422 `stage-reviewer-invalid`다.
    - 단계 방식 요청에서 `reviewerRequirements` 미충족이면 요청·승인 직전 모두 422 `reviewer-requirements-unmet`이다. 빠져 있으면 T010에서 고친다.
  - `evidence` 참조가 커널 재검토 전파·하류 조회에 나온다.
  - `POST /artifacts`의 CMP 생성을 거부한다.
  - 영업의 CMP 일반 API는 403이다.
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation

- [ ] T007 커널 참조 종류 `evidence` 스키마·마이그레이션 `0023_reference_evidence`(C7)
  - 하류 조회 응답·DTO에 relation `evidence` 노출
  - 웹 링크 패널 문구 "증빙으로 인용"
  - 파일: `apps/api/prisma/schema/artifacts.prisma`, `apps/api/prisma/migrations/0023_reference_evidence/migration.sql`, `apps/api/src/modules/artifacts/presentation/dto/`, `apps/web/src/messages/ko.json`
- [ ] T008 정책 `canRead`에 CMP 영업 좁힘을 넣는다. REV 규칙을 `type ∈ {REV, CMP}`로 넓힌다(C15).
  - 일반 산출물 API의 CMP 생성 차단
  - `users/get-me` 권한 이름 `compliance.campaign.manage`·`compliance.template.edit`·`compliance.adhoc`
  - 파일: `apps/api/src/shared/authz/policy.ts`, `apps/api/src/modules/artifacts/presentation/artifacts.controller.ts`, `apps/api/src/modules/users/application/get-me.query.ts`
- [ ] T009 검토 공통 선택 훅(C10)
  - `ReviewProfile.approvedStatus?`: 승인 전이·감사·알림 문구에 사용
  - `ReviewProfile.excludedReviewers?`: 단계 후보·요청 검증·결재자 재지정
  - `checkReviewedTransition`에 `in_review → waived`
  - 파일: `apps/api/src/modules/reviews/application/review-profile.ts`, `apps/api/src/modules/reviews/application/review-workflow.ts`, `apps/api/src/modules/reviews/domain/reviewed-transition.ts`
- [ ] T010 단계 방식 요청의 `reviewerRequirements` 검사 확인·보완(C10, FR-024). T006 결과가 실패할 때만 고친다. 단계 요청 경로에서 `requireRequirements`를 호출하고, 미충족 요건을 `data`로 돌려준다: `apps/api/src/modules/reviews/application/review-workflow.ts`
- [ ] T011 컴플라이언스 스키마·마이그레이션 `0024_compliance`
  - data-model 전 엔터티: `ComplianceTemplate`·`ComplianceTemplateVersion`·`ComplianceApprovalLineVersion`·`ComplianceCampaign`·`ComplianceCampaignTarget`·`ComplianceAssessment`·`ComplianceVersion`·`ComplianceGroundItem`·`ComplianceCitation`·`ComplianceJudgment`·`ComplianceJudgmentGround`·`ComplianceException`·`ComplianceAction`·`ComplianceActionEvent`
  - 특히 다음 제약을 넣는다.
    - `ComplianceTemplate.name`·`ComplianceCampaign.name`: 대소문자 무시 고유
    - `ComplianceTemplateVersion.versionNo`·`ComplianceApprovalLineVersion.versionNo`: 평가표별 고유
    - `ComplianceAssessment.campaignId`+`ComplianceAssessment.systemId` 부분 고유: `campaignId IS NOT NULL AND discardedAt IS NULL`
    - `ComplianceAction.no`: 평가별 고유
    - `ComplianceCitation` 고유 키
    - data-model 인덱스 전부
  - 파일: `apps/api/prisma/schema/compliance.prisma`, `apps/api/prisma/migrations/0024_compliance/migration.sql`
- [ ] T012 평가표 도메인(C1·C19)
  - 항목 번호·검증·근거 키, 결재선 단계 검증, 기준값 기본 900
  - data-model 인용: `ComplianceTemplate.name`·`ComplianceTemplate.description`·`ComplianceTemplate.active`·`ComplianceTemplate.nextItemNo`·`ComplianceTemplateVersion.items`·`ComplianceTemplateVersion.passThreshold`·`ComplianceApprovalLineVersion.stages`
  - 평가표는 삭제하지 않고 사용 중지만 한다.
  - 파일: `apps/api/src/modules/compliance/domain/templates.ts`
- [ ] T013 평가표 저장소·응용 서비스
  - 현재 버전 조회, 버전 발행(data-model `ComplianceTemplateVersion.versionNo`·`ComplianceApprovalLineVersion.versionNo`)
  - 감사 `cmp_template.*`·`cmp_approval_line.published`
  - 항목 근거 인용 고정: 승인 버전만. 기준선 항목은 `BaselineConformance.citableItems`
  - 파일: `apps/api/src/modules/compliance/infrastructure/prisma-template.repository.ts`, `apps/api/src/modules/compliance/application/templates.service.ts`
- [ ] T014 [P] 리뷰 공개 서비스 `ReviewEvidence`(C8)
  - `forSystem(systemId, viewer)`: 게이트별 최신 승인 버전의 체크리스트 응답(템플릿 근거 포함)·지적사항(현재 상태)·주요 사용 기술. 볼 수 있는 것만.
  - `resolve(citations)`: 인용의 현재 표시값
  - 단위·통합 테스트를 같은 작업에 포함한다.
  - 파일: `apps/api/src/modules/gate-reviews/application/review-evidence.ts`, `apps/api/src/modules/gate-reviews/index.ts`, `apps/api/src/modules/gate-reviews/gate-reviews.module.ts`, `apps/api/test/integration/gate-reviews.int.spec.ts`
- [ ] T015 [P] ADR 공개 서비스 `AdrExceptions.forSystem(systemId)`(C8·C9)
  - 시스템 대상 승인 ADR 버전의 관련 기술·예외 사유·conflicts. `adr_system`·`adr_technology` 사용.
  - 통합 테스트 포함
  - 파일: `apps/api/src/modules/decisions/application/adr-exceptions.ts`, `apps/api/src/modules/decisions/index.ts`, `apps/api/src/modules/decisions/decisions.module.ts`, `apps/api/test/integration/decisions.int.spec.ts`
- [ ] T016 기본 평가표·결재선 틀 시드(C22, FR-004)
  - `seed:compliance`: "운영 시스템 정기 점검" 10항목. 근거는 운영에 승인 원칙·기준선이 있으면 인용하고, 없으면 비운다.
  - 결재선: 1단계 TA, 2단계 영역 무관
  - 멱등
  - 파일: `apps/api/scripts/seed-compliance.ts`, `apps/api/package.json`
- [ ] T017 OpenAPI 생성·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T018 002~005 회귀(단위·통합·E2E)를 돌린다. 검토 공통 훅·정책·`evidence` 관계가 원칙·기준선·ADR·리뷰 동작을 바꾸지 않았는지 확인한다.

**Checkpoint**: 다음이 갖춰지고 기존 기능 회귀가 없다.

- 예외 승인 상태와 결재자 제외 훅이 검토 공통에서 동작한다.
- 증빙 참조가 전파된다.
- 기준 데이터와 리뷰·ADR 공개 조회가 준비되어 있다.

---

## Phase 3: User Story 1 - 평가 회차를 열고 시스템별 평가를 배정한다 (Priority: P1) 🎯 MVP

**Goal**: 회차를 만들고 대상·담당을 정한다. 시작하면 시스템마다 `CMP-NNNN` v1 초안이 생긴다(평가표 버전 고정). 수시 평가도 만든다(FR-005~FR-009).

**Independent Test**: 관리자로 금융 시스템 3개와 기본 평가표로 회차를 시작하면 다음을 확인한다.

- `CMP-NNNN` 3건이 생긴다.
- 각 평가 버전에 평가표·결재선 틀 버전이 고정된다.
- 담당자에게 할 일이 생긴다.
- 같은 시스템을 다시 넣으면 기존 평가로 안내된다.

### Tests for User Story 1

- [ ] T019 [P] [US1] `cmp@1` 본문 단위 테스트
  - K 키 집합 = 평가표 항목 집합
  - 링크 http/https, 길이 제한
  - 인용 ≤5
  - 예외 모양(adr·own)
  - data-model 인용: `cmp@1.technologies`·`cmp@1.removedTechnologies`·`cmp@1.items`·`cmp@1.baselineItems`
  - 파일: `apps/api/src/modules/compliance/domain/cmp-body.spec.ts`
- [ ] T020 [P] [US1] 회차 도메인 단위 테스트
  - 상태 전이 draft → open → closed
  - 대상 부문 소속
  - 아키텍트는 자기 부문만
  - data-model 인용: `ComplianceCampaign.status`·`ComplianceCampaign.divisionCodes`·`ComplianceCampaignTarget.systemId`
  - 파일: `apps/api/src/modules/compliance/domain/campaign.spec.ts`
- [ ] T021 [P] [US1] 통합 테스트
  - 회차 생성·시작
    - 평가 3건, 버전 고정
    - 근거 커널 참조 복사(`grounds`, `ComplianceGroundItem`)
  - 시작 재시도 멱등. 이미 평가가 있는 대상은 `skipped`로 응답한다.
  - 진행 중 대상 추가는 회차 고정 버전으로 만든다.
  - 거부 사례
    - 사용 중지 평가표·시스템
    - 종료 회차
    - 다른 부문 아키텍트 403
    - 수행팀·영업의 회차 생성 403
  - 수시 평가: 부문 아키텍트만 만들고, 고유 제약이 없다.
  - 담당 변경: 같은 부문 아키텍트·관리자만
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation for User Story 1

- [ ] T022 [P] [US1] `cmp@1` zod 본문과 평가표 맞춤 함수 `alignItems`(C2)
  - data-model 인용: `cmp@1.technologies`·`cmp@1.removedTechnologies`·`cmp@1.baselineItems`·`cmp@1.items`
  - 파일: `apps/api/src/modules/compliance/domain/cmp-body.ts`
- [ ] T023 [P] [US1] 회차 도메인(C16)
  - data-model 인용: `ComplianceCampaign.name`·`ComplianceCampaign.dueOn`·`ComplianceCampaign.templateId`·`ComplianceCampaign.templateVersionId`·`ComplianceCampaign.lineVersionId`·`ComplianceCampaign.divisionCodes`·`ComplianceCampaign.status`·`ComplianceCampaignTarget.assessorId`·`ComplianceCampaignTarget.selfCheckerId`
  - 파일: `apps/api/src/modules/compliance/domain/campaign.ts`
- [ ] T024 [US1] 평가 저장소와 생성 서비스(C3·C4·C6)
  - 생성 순서
    1. 커널 산출물 CMP를 만든다(부문 = 시스템 소속 부문).
    2. 평가 행, v1 초안, `ComplianceVersion`(고정 버전)을 만든다.
    3. 평가표 항목 근거를 커널 `grounds`와 `ComplianceGroundItem`으로 동기화한다.
  - 기본 제목: "시스템 · 회차", 수시는 "시스템 · 수시 YYYY-MM-DD"
  - 감사 `cmp_assessment.created`
  - data-model 인용: `ComplianceAssessment.artifactId`·`ComplianceAssessment.systemId`·`ComplianceAssessment.campaignId`·`ComplianceAssessment.templateId`·`ComplianceAssessment.assessorId`·`ComplianceAssessment.selfCheckerId`·`ComplianceAssessment.nextActionNo`·`ComplianceVersion.templateVersionId`·`ComplianceVersion.lineVersionId`·`ComplianceGroundItem.itemNo`
  - 파일: `apps/api/src/modules/compliance/infrastructure/prisma-assessment.repository.ts`, `apps/api/src/modules/compliance/application/assessment-writer.ts`
- [ ] T025 [US1] 회차 서비스(C16)
  - 생성·수정·대상 지정·시작·대상 추가·종료
  - 시작은 50개 단위로 끊어 처리하고 멱등이다.
  - 담당 기본값: 부문 아키텍트, 최신 리뷰 요청자
  - 담당자 할 일 `cmp_assigned`, 감사 `cmp_campaign.*`
  - 수시 평가 생성(FR-008), 담당 변경(FR-009)
  - 시스템 병합 시 resolve
  - 파일: `apps/api/src/modules/compliance/application/campaigns.service.ts`, `apps/api/src/modules/compliance/infrastructure/prisma-campaign.repository.ts`
- [ ] T026 [US1] 컨트롤러와 DTO
  - `/compliance/campaigns`·`{id}`·`start`·`targets`·`close`
  - `POST /compliance/assessments`(수시)
  - `PATCH …/assignees`
  - `GET …/versions/{versionNo}`
  - 파일: `apps/api/src/modules/compliance/presentation/campaigns.controller.ts`, `apps/api/src/modules/compliance/presentation/assessments.controller.ts`, `apps/api/src/modules/compliance/presentation/dto/`
- [ ] T027 [US1] OpenAPI·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T028 [US1] 회차 화면
  - 목록
  - 상세: 대상 배정 표에서 부문 시스템을 일괄 선택하고, 담당 콤보박스·시작 버튼을 둔다.
  - 시작 진행 애니메이션: 시스템마다 평가가 생기는 흐름
  - 이미 있는 평가 안내
  - 파일: `apps/web/src/app/(shell)/compliance/campaigns/page.tsx`, `apps/web/src/app/(shell)/compliance/campaigns/[id]/page.tsx`, `apps/web/src/features/compliance/campaign-targets.tsx`, `apps/web/src/features/compliance/campaign-form.tsx`
- [ ] T029 [US1] 시스템 화면의 "수시 평가" 버튼과 담당 변경 대화상자: `apps/web/src/features/compliance/adhoc-assessment-button.tsx`, `apps/web/src/features/compliance/assignees-dialog.tsx`

**Checkpoint**: 회차를 시작하면 평가가 배정된다.

---

## Phase 4: User Story 2 - 수행팀이 자가 점검하고 아키텍트가 항목별로 판정한다 (Priority: P1)

**Goal**: 역할별 저장 범위, 제출·보완 요청, 판정 규칙, 차이 표시(FR-010~FR-015).

**Independent Test**: 항목 8개(필수 5개)에서 다음을 확인한다.

- 필수 4개만 응답하면 제출이 막힌다.
- 제출 후 2개를 미준수로 판정하면 자가 점검 값과 판정 값이 나란히 보인다.

### Tests for User Story 2

- [ ] T030 [P] [US2] 자가 점검·판정 규칙 단위 테스트
  - 자가 점검
    - 미충족·해당 없음은 설명 필수
    - 증빙 필요 항목을 충족으로 답하면 링크·인용 ≥1
    - 필수 미응답이면 제출 불가
  - 판정
    - 미준수·예외·해당 없음은 의견 ≥10자
    - 차이 판정: 충족 ↔ 미준수 등
  - data-model 인용: `cmp@1.items`, `ComplianceTemplateVersion.items`(required·evidenceRequired)
  - 파일: `apps/api/src/modules/compliance/domain/answers.spec.ts`
- [ ] T031 [P] [US2] 통합 테스트
  - 역할별 저장 범위: 자가 점검 담당이 판정 칸을 보내도 무시되거나 403이다. 판정자는 자가 점검 칸을 바꾸지 못한다.
  - 제출 후 자가 점검 저장 409 `self-check-locked`
  - 제출 전 판정 409 `self-check-pending`
  - 자가 점검 담당이 없으면 평가 담당이 작성한다(`selfByArchitect`).
  - 보완 요청: 사유 <10자 422, 다시 열림·할 일
  - `If-Match` 충돌 409(최신 본문)
  - 다른 부문 수행팀 403
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation for User Story 2

- [ ] T032 [P] [US2] 자가 점검·판정 규칙 도메인과 차이 계산(C5)
  - data-model 인용: `cmp@1.items`·`ComplianceVersion.selfSubmittedAt`·`ComplianceVersion.selfByArchitect`
  - 파일: `apps/api/src/modules/compliance/domain/answers.ts`
- [ ] T033 [US2] 작성 서비스의 역할별 저장(C5)
  - `saveSelfCheck`·`saveJudgment`
  - 받은 범위만 덮어쓰고, 같은 버전 etag로 낙관적 락
  - 제출 `submitSelfCheck`: 할 일 `cmp_self_submitted`
  - 보완 요청 `returnSelfCheck`: 사유, 할 일 `cmp_self_returned`
  - 감사: 편집자별 첫 저장, 제출, 보완 요청
  - data-model 인용: `ComplianceVersion.selfSubmittedAt`·`ComplianceVersion.selfSubmittedBy`
  - 파일: `apps/api/src/modules/compliance/application/assessment-writer.ts`
- [ ] T034 [US2] 엔드포인트
  - `PATCH …/self-check`, `POST …/self-check/submission`, `POST …/self-check/return`, `PATCH …/judgment`
  - 문제 코드 `self-check-locked`·`self-check-pending`을 API·웹에 등록한다.
  - 파일: `apps/api/src/modules/compliance/presentation/assessments.controller.ts`, `apps/api/src/shared/problem/problem.ts`, `apps/web/src/shared/lib/api/problem.ts`
- [ ] T035 [US2] OpenAPI·클라이언트 재생성: `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T036 [US2] 항목 응답 표(공용)
  - 항목별 질문·안내·근거 인용·필수·증빙 표시
  - 충족/미충족/해당 없음 키보드 선택
  - 설명·증빙 링크
  - 응답 진행 막대
  - 자가 점검 편집 화면: 자동 저장·충돌 대화상자 공용, 제출 확인
  - 파일: `apps/web/src/features/compliance/item-answers.tsx`, `apps/web/src/app/(shell)/compliance/[code]/self-check/page.tsx`, `apps/web/src/features/compliance/self-check-editor.tsx`
- [ ] T037 [US2] 판정 편집 화면
  - 자가 점검 값은 읽기 전용으로 옆에 둔다.
  - 판정 4종 선택과 의견
  - 차이 표시 "자가 점검: 충족 / 판정: 미준수"
  - 보완 요청 대화상자
  - 파일: `apps/web/src/app/(shell)/compliance/[code]/judge/page.tsx`, `apps/web/src/features/compliance/judgment-editor.tsx`, `apps/web/src/features/compliance/return-dialog.tsx`

**Checkpoint**: 자가 점검 → 판정까지 된다.

---

## Phase 5: User Story 4 - 시스템 사용 기술을 기준선과 자동 대조한다 (Priority: P1)

**Goal**: 사용 기술 초기값·편집, 기준선 대조 `B-n` 항목, 예외 후보(FR-019~FR-022).

US3(증빙)보다 먼저 한다. 예외 후보와 `B-n` 근거가 증빙 인용의 대상이 되기 때문이다.

**Independent Test**: 금융 TA 기준선의 금지 기술 1개와 기한 지난 퇴출 예정 기술 1개를 사용 기술에 넣으면 다음을 확인한다.

- `B-1`·`B-2`가 생긴다.
- 그중 하나를 예외로 채택한 승인 ADR이 있으면, 그 항목에 "예외 승인 + ADR 인용" 후보가 채워진다.

### Tests for User Story 4

- [ ] T038 [P] [US4] 기준선 대조 번호 맞춤 단위 테스트
  - (기술, 인용) 쌍이 같으면 번호·판정을 유지한다.
  - 사라진 쌍은 버리고, 새 쌍은 다음 번호를 받는다. 번호는 줄지 않는다.
  - ADR 후보가 있으면 판정 초기값을 채우되, 이미 판정했으면 덮어쓰지 않는다.
  - data-model 인용: `cmp@1.baselineItems`·`cmp@1.items`
  - 파일: `apps/api/src/modules/compliance/domain/baseline-items.spec.ts`
- [ ] T039 [P] [US4] 통합 테스트
  - 생성 시 사용 기술 초기값(ADR·리뷰 출처)
  - 기술 추가·삭제(삭제 사유 필수) → `B-n` 재계산
  - 근거 기준선 항목 커널 참조
  - ADR 예외 후보
  - 사용 기술 0개는 경고
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation for User Story 4

- [ ] T040 [P] [US4] 기준선 대조 도메인 `reconcileBaselineItems`(C9)
  - data-model 인용: `cmp@1.baselineItems`·`cmp@1.items`
  - 파일: `apps/api/src/modules/compliance/domain/baseline-items.ts`
- [ ] T041 [US4] 사용 기술·대조 서비스(C8·C9)
  - 초기값 = `AdrExceptions` 관련 기술 ∪ `ReviewEvidence` 주요 사용 기술
  - 저장할 때 `BaselineConformance.check`(시스템 부문)로 재계산하고, `B-n` 근거를 커널 `grounds`와 `ComplianceGroundItem`으로 동기화한다.
  - 예외 후보 채움
  - 감사 `cmp_assessment.technologies_changed`
  - data-model 인용: `cmp@1.technologies`·`cmp@1.removedTechnologies`
  - 파일: `apps/api/src/modules/compliance/application/technologies.ts`, `apps/api/src/modules/compliance/application/assessment-writer.ts`
- [ ] T042 [US4] 사용 기술 편집기(출처 배지 ADR·리뷰·직접, 삭제 사유)와 기준선 대조 패널
  - 금지·퇴출 예정 띠
  - 예외 후보 ADR 칩
  - 재계산 시 항목이 들어오고 나가는 애니메이션
  - 파일: `apps/web/src/features/compliance/technologies-editor.tsx`, `apps/web/src/features/compliance/baseline-items-panel.tsx`

**Checkpoint**: 기준선 어긋남이 평가 항목으로 들어온다.

---

## Phase 6: User Story 3 - 기존 리뷰·ADR을 증빙으로 끌어온다 (Priority: P1)

**Goal**: 참고 증빙 후보, 증빙 인용(버전 고정·`evidence` 참조), 현재 상태 표시, 리뷰·ADR 역방향 표시(FR-016~FR-018).

**Independent Test**: `BSL-TA-0003@v2 #7`을 근거로 둔 리뷰 체크리스트 항목이 있는 시스템에서 다음을 확인한다.

- 같은 근거를 가진 평가 항목에 그 리뷰 응답이 참고 증빙으로 보인다.
- 인용하면 `REV-NNNN@vN C-n`으로 고정된다.

### Tests for User Story 3

- [ ] T043 [P] [US3] 통합 테스트
  - `GET …/evidence-candidates`: 같은 근거 키 매칭, 다른 버전 응답은 버전 표시, 볼 수 없는 리뷰 제외
  - 인용 저장: 커널 `evidence` 참조와 `ComplianceCitation`, 대체·폐기 대상 422
  - 인용한 지적사항이 종결되면 현재 상태가 갱신된다.
  - 리뷰 상세 하류에 CMP가 나온다.
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation for User Story 3

- [ ] T044 [US3] 증빙 후보 서비스(C8)
  - `ReviewEvidence.forSystem`과 `AdrExceptions.forSystem`을 항목 근거 키로 묶는다.
  - 직전 승인 평가의 유효 예외 후보를 더한다(C13 미리 채우기와 같은 함수).
  - 파일: `apps/api/src/modules/compliance/application/evidence.ts`
- [ ] T045 [US3] 인용 동기화(C7)
  - 저장할 때 `items[].self.citations`·`judgment.citations`·ADR형 `exception`을 커널 `evidence` 참조와 `ComplianceCitation`으로 맞춘다.
  - 상세 응답에 `ReviewEvidence.resolve`의 현재 상태를 붙인다.
  - data-model 인용: `ComplianceCitation.itemKey`·`ComplianceCitation.part`·`ComplianceCitation.target`·`ComplianceCitation.targetNo`
  - 파일: `apps/api/src/modules/compliance/application/citations.ts`, `apps/api/src/modules/compliance/application/assessment-writer.ts`
- [ ] T046 [US3] 엔드포인트 `GET …/evidence-candidates`, OpenAPI·클라이언트 재생성: `apps/api/src/modules/compliance/presentation/assessments.controller.ts`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T047 [US3] 증빙 후보 서랍
  - 항목 옆 "참고 증빙 n"
  - 리뷰 응답·지적사항(심각도·상태)·ADR 예외
  - 한 번에 인용하고, 인용 칩에 현재 상태를 표시한다.
  - 리뷰·ADR 상세의 "이 산출물을 인용한 평가" 표시(공용 링크 패널)
  - 파일: `apps/web/src/features/compliance/evidence-drawer.tsx`, `apps/web/src/features/compliance/citation-chips.tsx`, `apps/web/src/shared/review/links-panel.tsx`

**Checkpoint**: 리뷰·ADR 판단을 증빙으로 다시 쓰지 않고 인용한다.

---

## Phase 7: User Story 5 - 단계 결재로 평가를 확정하고 준수율·등급을 얻는다 (Priority: P1)

**Goal**: 사전 검사, 단계 결재 프로필, 예외 결재자 요건, 승인 직전 재검사, 예외 승인 상태, 점수 저장·조회용 행(FR-023~FR-033).

**Independent Test**: 항목 10개(해당 없음 2, 준수 6, 예외 1, 미준수 1 — 필수 아님)를 2단계로 승인하면 다음을 확인한다.

- 준수율 87.5%, 등급 "부분 준수", 상태 "예외 승인"이다.
- 본문·판정이 잠긴다.
- 1단계 반려 시 평가 담당에게 돌아간다.

### Tests for User Story 5

- [ ] T048 [P] [US5] 점수 단위 테스트(C11, 헌장 IV "점수 계산")
  - 기본 계산: 87.5% 사례, 반올림, 천분율
  - 분모 0이면 null
  - 필수 미준수가 있으면 noncompliant(B-n 포함)
  - 기준값 경계: 899·900
  - data-model 인용: `ComplianceVersion.rate`·`ComplianceVersion.grade`·`ComplianceVersion.counts`·`ComplianceTemplateVersion.passThreshold`
  - 파일: `apps/api/src/modules/compliance/domain/score.spec.ts`
- [ ] T049 [P] [US5] 사전 검사·예외 단위 테스트
  - 막는 문제(FR-027 목록)
    - 자가 점검 미제출
    - 판정 누락
    - 의견 누락
    - 예외 근거 없음
    - 자체 예외 만료일이 승인일 + 12개월 초과
    - 시정 조치 없는 미준수
  - 경고: 기술 0, 차이 있음
  - data-model 인용: `cmp@1.items`(exception)·`ComplianceException.expiresOn`
  - 파일: `apps/api/src/modules/compliance/domain/readiness.spec.ts`
- [ ] T050 [P] [US5] 통합 테스트
  - `readiness`: problems·warnings·점수 미리보기
  - 단계 후보: 요건 영역·시스템 부문, 평가 담당·편집자·자가 점검 담당 제외
  - 자체 예외가 있는데 근거 영역 아키텍트가 없으면 요청 422
  - 현재 단계 아님 409
  - 반려 후 1단계부터
  - 마지막 승인 직전 새 기준선 어긋남이면 409 `assessment-stale`, 평가 담당 할 일
  - 승인 결과
    - 상태 waived/approved
    - `ComplianceVersion` 점수 저장
    - `ComplianceJudgment`·`ComplianceJudgmentGround`·`ComplianceException` 행
    - 본문 수정 거부
  - 철회 → 초안
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation for User Story 5

- [ ] T051 [P] [US5] 점수 도메인 `scoreOf`(C11): `apps/api/src/modules/compliance/domain/score.ts`
- [ ] T052 [P] [US5] 사전 검사·예외 기한 도메인(C13, FR-023·FR-027): `apps/api/src/modules/compliance/domain/readiness.ts`, `apps/api/src/modules/compliance/domain/exception.ts`
- [ ] T053 [US5] 컴플라이언스 검토 프로필(C10)
  - `approvalStages`: 고정 결재선, 시스템 부문
  - `excludedReviewers`: 자가 점검 담당
  - `checkReady`
  - `reviewerRequirements`: 자체 예외 근거의 영역 × 범위
  - `beforeApproved`: 기준선·근거 재검사, `assessment-stale`, 평가 담당 할 일
  - `approvedStatus`: 예외 ≥1이면 waived
  - `afterApproved`: 점수·조회용 행·예외 행을 같은 트랜잭션에서
  - 할 일 종류 `cmp_review`·`cmp_stage_turn`·`cmp_rejected`·`cmp_approved`·`cmp_reviewer_needed`
  - data-model 인용: `ComplianceVersion.rate`·`ComplianceVersion.grade`·`ComplianceVersion.counts`·`ComplianceVersion.approvedAt`·`ComplianceJudgment.value`·`ComplianceJudgment.required`·`ComplianceJudgmentGround.groundItemNo`·`ComplianceException.kind`·`ComplianceException.groundKey`·`ComplianceException.reason`·`ComplianceException.expiresOn`
  - 파일: `apps/api/src/modules/compliance/application/compliance-profile.ts`, `apps/api/src/modules/compliance/application/assessment-readiness.ts`, `apps/api/src/modules/compliance/compliance.module.ts`
- [ ] T054 [US5] 결재 엔드포인트(005 단계 방식과 같은 모양)
  - `readiness`, `stage-candidates`, `review-request`, `stages/{order}/reviewer`, `decisions`
  - 문제 코드 `assessment-stale` 등록
  - OpenAPI·클라이언트 재생성
  - 파일: `apps/api/src/modules/compliance/presentation/assessments.controller.ts`, `apps/api/src/shared/problem/problem.ts`, `apps/web/src/shared/lib/api/problem.ts`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T055 [US5] 사전 검사 패널(막는 문제·경고·점수 미리보기)과 예외 입력
  - ADR 인용 또는 사유·만료일
  - 만료일 선택기 최대 12개월
  - 결재 요청 대화상자: 공용 단계 결재자 지정, 예외 근거 결재자 요건 안내
  - 파일: `apps/web/src/features/compliance/readiness-panel.tsx`, `apps/web/src/features/compliance/exception-input.tsx`, `apps/web/src/features/compliance/request-dialog.tsx`
- [ ] T056 [US5] 평가 상세 화면
  - 머리: 원형 준수율 다이얼(애니메이션 채움)·등급·상태·공용 결재 진행 레일·재검토 필요
  - 항목: 자가 점검·판정·근거·증빙
  - 기준선 대조, 사용 기술, 예외
  - 결재 차례 결정 패널
  - 파일: `apps/web/src/app/(shell)/compliance/[code]/page.tsx`, `apps/web/src/app/(shell)/compliance/[code]/v/[versionNo]/page.tsx`, `apps/web/src/features/compliance/assessment-detail.tsx`, `apps/web/src/features/compliance/score-dial.tsx`

**Checkpoint**: 평가를 결재로 확정하고 점수를 얻는다. P1 MVP 완료.

---

## Phase 8: User Story 6 - 미준수 시정 조치와 예외 만료를 추적한다 (Priority: P2)

**Goal**: 시정 조치 생성·전이·시정 완료, 예외 만료 표시와 다음 평가 미리 채우기(FR-026·FR-034~FR-036).

**Independent Test**: 시정 조치 2건을 가진 승인 평가에서 다음을 확인한다.

- 1건을 종결하면 점수는 그대로이고 진행률만 바뀐다.
- 만료된 예외가 시스템 화면에 보인다.
- 다음 회차 평가에는 만료된 예외가 미리 채워지지 않는다.

### Tests for User Story 6

- [ ] T057 [P] [US6] 시정 조치 전이 단위 테스트
  - open → resolved(조치 내용 ≥10자) → closed
  - 다시 열기(사유)
  - 관련 항목은 미준수여야 한다.
  - data-model 인용: `ComplianceAction.status`·`ComplianceAction.itemKeys`·`ComplianceActionEvent.kind`·`ComplianceActionEvent.note`
  - 파일: `apps/api/src/modules/compliance/domain/action.spec.ts`
- [ ] T058 [P] [US6] 통합 테스트
  - 생성 권한: 판정자는 초안, 결재자는 결재 중·승인 후. 그 외 403.
  - 담당자 검증: 평가를 볼 수 있는 사람만
  - 번호 `A-n`, 할 일·알림
  - 조치함·종결·다시 열기 권한
  - 시정 완료 계산
  - 점수 불변
  - 다음 평가 미리 채우기: 유효 예외는 후보, 만료 예외는 안내만
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation for User Story 6

- [ ] T059 [P] [US6] 시정 조치 도메인(C14): `apps/api/src/modules/compliance/domain/action.ts`
- [ ] T060 [US6] 시정 조치 저장소·서비스
  - 생성·수정·전이·이력
  - 할 일 `cmp_action_assigned`·`cmp_action_resolved`·`cmp_action_reopened`
  - 감사
  - data-model 인용: `ComplianceAction.no`·`ComplianceAction.title`·`ComplianceAction.body`·`ComplianceAction.assigneeId`·`ComplianceAction.dueOn`·`ComplianceAssessment.nextActionNo`·`ComplianceActionEvent.links`
  - 파일: `apps/api/src/modules/compliance/infrastructure/prisma-action.repository.ts`, `apps/api/src/modules/compliance/application/actions.service.ts`
- [ ] T061 [US6] 예외 미리 채우기(C13)
  - 회차 시작·수시 생성·재평가 때 직전 승인 평가의 `ComplianceException.groundKey`로 맞춘다.
  - 만료 여부: `ComplianceException.expiresOn` ≥ 오늘(KST)
  - 본문에 `cmp@1.items` prefill을 기록한다.
  - 파일: `apps/api/src/modules/compliance/application/evidence.ts`, `apps/api/src/modules/compliance/application/assessment-writer.ts`
- [ ] T062 [US6] 시정 조치 엔드포인트(`/actions`·`{no}`·`transitions`), OpenAPI·클라이언트 재생성: `apps/api/src/modules/compliance/presentation/actions.controller.ts`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T063 [US6] 시정 조치 패널·폼·이력
  - 상세 하단
  - 진행률 띠, "시정 완료" 배지
  - 조치함·종결·다시 열기 대화상자
  - `?action=n` 딥링크
  - 파일: `apps/web/src/features/compliance/actions-panel.tsx`, `apps/web/src/features/compliance/action-form.tsx`, `apps/web/src/features/compliance/action-transition-dialog.tsx`

**Checkpoint**: 미준수가 시정 조치로 이어진다.

---

## Phase 9: User Story 7 - 부문·회차별 컴플라이언스 현황을 본다 (Priority: P2)

**Goal**: 목록·현황판·시스템 화면·영업 Progress·인용·⌘K·비교·인쇄·원칙·기준선 역조회(FR-040~FR-047·FR-050).

**Independent Test**: 준수·부분 준수·미준수 시스템 3개를 승인한 회차에서 다음을 확인한다.

- 등급 분포·평균 준수율이 맞다.
- 영업에게는 항목 판정·의견·조치 내용이 보이지 않는다.

### Tests for User Story 7

- [ ] T064 [P] [US7] 통합 테스트
  - 목록 필터: 회차·부문·시스템·상태·등급·재검토·열린 조치·기한 초과·근거, 검색·페이지
  - 현황판 집계(볼 수 있는 평가만)
  - 미준수 상위 근거
  - 역조회 `GET /compliance/grounds/{code}/judgments`
  - 시스템 화면 추이
  - 영업
    - Progress 모양만(본문·의견·사유·조치 내용 필드 없음)
    - 결재 요청 전 평가 404
    - ⌘K ID·제목만
  - 반출 감사·영업 403
  - 비교: 버전·다른 회차
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`

### Implementation for User Story 7

- [ ] T065 [US7] 조회 서비스(C15·C20)
  - 목록 쿼리
  - 상세 뷰: 전체 / 영업 `AssessmentProgress`
  - 시정 완료·기한 초과 계산
  - 버전·회차 비교
  - 파일: `apps/api/src/modules/compliance/application/assessment-queries.ts`, `apps/api/src/modules/compliance/application/assessment-views.ts`
- [ ] T066 [US7] 현황판·시스템 화면·역조회 쿼리(C12·C20)
  - 진행률, 등급 분포, 평균 준수율, 상위 근거 10, 만료 임박 예외, 기한 지난 조치
  - 파일: `apps/api/src/modules/compliance/application/dashboard.ts`, `apps/api/src/modules/compliance/application/system-view.ts`
- [ ] T067 [US7] 반출(C21): `POST …/export`, 회차 요약 `GET /compliance/campaigns/{id}/summary`, 감사·워터마크 정보: `apps/api/src/modules/compliance/application/exports.ts`
- [ ] T068 [US7] 엔드포인트와 ⌘K CMP 등록
  - 엔드포인트: 목록·상세·compare·export·dashboard·grounds·`/systems/{id}/compliance`
  - ⌘K: ID·시스템·회차 이름, 영업은 결재 요청 이후 ID·제목
  - OpenAPI·클라이언트 재생성
  - 파일: `apps/api/src/modules/compliance/presentation/assessments.controller.ts`, `apps/api/src/modules/compliance/presentation/dashboard.controller.ts`, `apps/api/src/modules/search/`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T069 [US7] 현황판 화면
  - 부문별 등급 분포 띠(애니메이션), 준수율 게이지
  - 상위 근거 막대
  - 만료 임박 예외·기한 지난 조치 목록
  - 숫자를 누르면 필터된 목록으로 간다.
  - 파일: `apps/web/src/app/(shell)/compliance/page.tsx`, `apps/web/src/features/compliance/dashboard/`
- [ ] T070 [US7] 평가 목록
  - 한 줄 툴바 필터는 주소에 남는다.
  - 투명 표, 번호 페이지네이션
  - 진행 단계·등급·준수율·열린 조치
  - 파일: `apps/web/src/app/(shell)/compliance/assessments/page.tsx`, `apps/web/src/features/compliance/assessment-list.tsx`
- [ ] T071 [US7] 시스템 컴플라이언스 탭
  - 회차 추이 선, 유효 예외, 열린 조치
  - 리뷰 게이트 현황과 서로 오가는 탭
  - 파일: `apps/web/src/app/(shell)/systems/[id]/compliance/page.tsx`, `apps/web/src/features/compliance/system-compliance.tsx`
- [ ] T072 [US7] 영업 결과 화면, 인용 복사, 비교 화면
  - 인용 복사: 평가·항목·조치
  - 비교 화면: 항목 판정 변화·준수율 변화
  - 파일: `apps/web/src/features/compliance/assessment-progress.tsx`, `apps/web/src/features/compliance/citation-copy.tsx`, `apps/web/src/app/(shell)/compliance/[code]/compare/page.tsx`
- [ ] T073 [P] [US7] 인쇄 화면(평가·회차 요약, 워터마크)과 원칙·기준선 상세 역조회 패널("이 항목을 미준수·예외 판정한 평가 n건"): `apps/web/src/app/(print)/compliance/[code]/print/page.tsx`, `apps/web/src/app/(print)/compliance/campaigns/[id]/print/page.tsx`, `apps/web/src/features/compliance/compliance-print.tsx`, `apps/web/src/features/principles/`, `apps/web/src/features/baselines/`

**Checkpoint**: 부문·회차·시스템 단위로 컴플라이언스 현황을 본다.

---

## Phase 10: User Story 9 - 관리자·아키텍트가 평가표와 결재선 틀을 관리한다 (Priority: P2)

**Goal**: 평가표·결재선 틀 관리 화면(FR-001~FR-003).

**Independent Test**: 아키텍트로 항목 3개(기준선 항목 근거 2개)를 추가해 저장하면 새 버전이 된다. 그 뒤 연 회차의 평가에만 새 항목이 붙는다.

- [ ] T074 [P] [US9] 통합 테스트
  - 버전 발행, 근거 고정
  - 사용 중지 평가표로 회차 생성 422
  - 수행팀·영업 403
  - 기존 회차 불변
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`
- [ ] T075 [US9] 평가표 엔드포인트(`/compliance/templates`·`{id}`·`versions`·`approval-line`), OpenAPI·클라이언트 재생성: `apps/api/src/modules/compliance/presentation/templates.controller.ts`, `apps/api/src/openapi.json`, `packages/api-client/src/schema.d.ts`
- [ ] T076 [US9] 평가표 관리 화면
  - 항목 끌어서 순서 바꾸기(`@dnd-kit`)
  - 근거 선택기: 원칙·기준선 항목
  - 필수·증빙·영역
  - 등급 기준값
  - 결재선 단계 편집
  - 버전 이력
  - 파일: `apps/web/src/app/(shell)/admin/compliance-templates/page.tsx`, `apps/web/src/features/compliance/admin/`

---

## Phase 11: User Story 8 - 근거가 바뀌면 재검토 필요를 받는다 (Priority: P3)

**Goal**: 근거·증빙 변경 전파, 재검토 완료, 재평가, 평가표 근거 변경 할 일, 폐기(FR-037~FR-039).

**Independent Test**: 승인 평가가 인용한 기준선을 개정 승인하면 다음을 확인한다.

- 1분 안에 재검토 필요와 원인이 보인다.
- 재검토 완료 의견으로 해제된다.

- [ ] T077 [P] [US8] 통합 테스트
  - 근거(기준선 개정)와 증빙(리뷰 재리뷰 승인·ADR 대체)으로 재검토가 필요해지고 평가 담당 할 일이 생긴다.
  - 재검토 완료: 의견 ≥10자, 부문 아키텍트만
  - 재평가: 본문 복사·`B-n` 재계산·평가표 고정 유지, 승인 시 직전 superseded
  - 평가표 근거 변경 시 관리자 할 일
  - 폐기: 미승인만, 사유. 폐기 후 같은 (회차, 시스템)으로 새 평가를 만들 수 있다.
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`
- [ ] T078 [US8] 재평가·재검토 완료·폐기 서비스와 평가표 근거 변경 리스너
  - 할 일 `cmp_template_ground_changed`
  - 재검토 원인은 커널 needs-review causes를 사용한다(005 후속과 같은 방식).
  - data-model 인용: `ComplianceAssessment.discardedAt`
  - 파일: `apps/api/src/modules/compliance/application/assessment-writer.ts`, `apps/api/src/modules/compliance/application/template-grounds.listener.ts`
- [ ] T079 [US8] 엔드포인트(`revision`·`review-completion`·`discard`)와 웹 버튼
  - 상세 머리에 재평가·폐기 버튼
  - 공용 `NeedsReviewPanel area="compliance"`
  - 파일: `apps/api/src/modules/compliance/presentation/assessments.controller.ts`, `apps/web/src/features/compliance/assessment-actions.tsx`, `apps/web/src/shared/review/review-area.ts`

---

## Phase 12: User Story 10 - 내 할 일과 알림으로 평가 업무를 이어간다 (Priority: P3)

**Goal**: 기한 cron과 할 일·알림 종류 정리(FR-048).

**Independent Test**: 다음 시점마다 해당 사람에게 할 일이 생긴다.

- 회차 시작 직후: 담당자들
- 자가 점검 제출: 평가 담당
- 1단계 승인: 2단계 결재자

마감 7일 전 알림은 cron을 두 번 호출해도 1번만 생긴다.

- [ ] T080 [P] [US10] 통합 테스트
  - 종류별 할 일·알림 생성과 처리 후 정리
  - cron 멱등
    - 회차 마감 7일 전
    - 시정 조치 3일 전·기한 지남
    - 예외 만료 30일 전·만료일
  - `CRON_SECRET` 없으면 401
  - 파일: `apps/api/test/integration/compliance.int.spec.ts`
- [ ] T081 [US10] 기한 cron(C17)
  - 경로 `/internal/cron/compliance-deadlines`(`20 23 * * *`)
  - 멱등 열(data-model 인용): `ComplianceAssessment.dueRemindedAt`·`ComplianceAction.remindedAt`·`ComplianceAction.overdueAt`·`ComplianceException.expiringNotifiedAt`·`ComplianceException.expiredAt`
  - 파일: `apps/api/src/modules/compliance/application/deadlines.ts`, `apps/api/src/modules/compliance/presentation/cron.controller.ts`, `apps/api/vercel.json`
- [ ] T082 [US10] 웹 할 일·알림 종류 이름·아이콘·링크(`cmp_*`, C18)와 감사 이력 행위 이름·색(`cmp_*`): `apps/web/src/messages/ko.json`, `apps/web/src/features/inbox/work-item-list.tsx`, `apps/web/src/features/inbox/notification-popover.tsx`, `apps/web/src/features/audit/audit-table.tsx`

---

## Phase 13: Polish & Cross-Cutting Concerns

- [ ] T083 [P] 시연·성능 데이터와 성능 확인(목록·현황판 2초 SC-003, 결과를 quickstart에 기록)
  - `seed:compliance demo`: 회차 1·평가 3(준수·부분·미준수)·예외·시정 조치
  - `seed:compliance perf`: 평가 3,000·시스템 200·회차 20, 운영에서 거부
  - 파일: `apps/api/scripts/seed-compliance.ts`, `specs/006-architecture-compliance/quickstart.md`
- [ ] T084 컴플라이언스 평가 E2E(헌장 IV)
  - 흐름
    1. 관리자가 회차를 시작한다.
    2. 수행팀이 자가 점검을 제출한다(증빙 인용 1회).
    3. 아키텍트가 판정한다: 미준수 1 + 시정 조치, 기준선 대조 예외 ADR 1.
    4. 2단계 결재로 예외 승인과 등급이 정해진다.
    5. 영업은 결과만 본다.
  - axe 라이트·다크
  - 파일: `apps/web/e2e/compliance.spec.ts`
- [ ] T085 [P] 접근성 E2E 셸 목록에 `/compliance`, `/compliance/assessments`, `/compliance/campaigns`, `/admin/compliance-templates`, 시스템 컴플라이언스 탭 추가: `apps/web/e2e/a11y.spec.ts`
- [ ] T086 [P] 홈 화면 연결
  - 거버넌스 보드의 CMP 행 OPEN(`href: '/compliance'`)
  - 내 자가 점검·결재 차례·임박 시정 조치
  - 파일: `apps/web/src/app/(shell)/page.tsx`
- [ ] T087 [P] 헤더 이미지 키 추가(compliance, complianceList, complianceDetail, complianceCampaigns, complianceTemplates, systemCompliance): `apps/web/src/shared/ui/hero-images.ts`
- [ ] T088 운영 반영
  - 운영 DB에 `0023`·`0024` 마이그레이션을 적용하고 `prisma migrate diff`로 차이가 없는지 확인한다.
  - `seed:compliance`를 실행하고 배포한다.
  - quickstart에 기록한다.
  - 파일: `specs/006-architecture-compliance/quickstart.md`
- [ ] T089 전체 회귀(단위·통합·E2E): 002~006
- [ ] T090 quickstart 수동 시나리오 1~13 확인(사용자 작업): `specs/006-architecture-compliance/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → 스토리 phase들 → Polish
- 스토리 사이의 의존은 다음과 같다.
  - US1 → US2: 자가 점검·판정은 평가 본문 위에서 한다.
  - US2 → US4: 기준선 대조 항목도 판정한다.
  - US4 → US3: 증빙 후보는 `B-n` 근거·예외 후보를 쓴다.
  - US3 → US5: 결재 재검사는 인용 유효성을 포함한다.
- US6(시정 조치)은 US5 사전 검사의 "시정 조치 없는 미준수"와 맞물린다.
  - US5 사전 검사 규칙은 US5에서 쓴다.
  - 조치 생성 API는 US6에서 만든다.
  - 그래서 US5의 E2E성 통합 시나리오는 조치 행을 저장소로 직접 넣어 검증하고, US6 이후 API로 바꾼다.
- US7(조회)은 US5 승인 데이터 위다.
- US9(관리)는 Foundational 시드로 대신할 수 있으므로 US1 뒤 아무 때나 해도 된다.
- US8·US10은 US5 뒤다.
- 우선순위 P1 안에서 US4를 US3보다 먼저 두는 것은 위 데이터 의존 때문이다.

### Within Each User Story

- 테스트 먼저(실패 확인) → 도메인 → 저장소·서비스 → 컨트롤러 → OpenAPI 재생성 → 웹

### Parallel Opportunities

- Foundational
  - 테스트 T003~T006은 서로 다른 파일이라 함께 쓴다.
  - 공개 서비스 T014(gate-reviews)·T015(decisions)는 서로 다른 모듈이라 병렬로 한다(에이전트 분담 적합).
- 각 스토리의 [P] 단위 테스트와 도메인 파일은 함께 진행한다(T019·T020·T022·T023, T048·T049·T051·T052 등).
- 통합 테스트는 한 파일(`compliance.int.spec.ts`)에 describe를 나눠 쓰므로 스토리 안에서는 순서대로 한다.
- 웹 인쇄(T073), 헤더 이미지(T087), 홈(T086), a11y(T085)는 다른 작업과 병렬로 한다.
- 웹 화면은 API 계약(OpenAPI 재생성) 뒤라면 같은 스토리의 다음 백엔드 작업과 병렬로 할 수 있다.

## Parallel Example: User Story 1

```text
T019 cmp-body.spec.ts  ┐
T020 campaign.spec.ts  ├─ 함께
T022 cmp-body.ts       │
T023 campaign.ts       ┘
→ T024 writer → T025 campaigns → T026 controllers → T027 openapi → T028·T029 웹(병렬)
```

## Parallel Example: Foundational

```text
T003·T004·T005·T006 테스트(병렬)
T007 evidence 관계 → T008 정책 → T009 공통 훅 → T010(필요 시)
T011 스키마 → T012 도메인 → T013 서비스 → T016 시드
T014 ReviewEvidence ┐ 병렬(다른 모듈)
T015 AdrExceptions  ┘
→ T017 openapi → T018 회귀
```

## Implementation Strategy

### MVP First

1. Setup + Foundational: 커널·공통 훅·정책·기준 데이터·공개 조회 서비스, 회귀 확인
2. US1 → US2 → US4 → US3 → US5: 회차 배정부터 자가 점검·판정·기준선 대조·증빙·결재 확정까지 되면 정기 점검을 실제로 돌릴 수 있다(P1 MVP, 체크포인트 Phase 7).

### Incremental Delivery

- 스토리 하나가 끝날 때마다 `main` 위로 rebase해 fast-forward로 병합한다(사용자 커밋 규칙).
- 마이그레이션이 든 단계(Foundational `0023`·`0024`)는 운영 DB 적용을 확인한 뒤에만 `main`에 push한다.
- 이후 순서: US6(시정 조치·예외) → US7(현황) → US9(관리 화면) → US8(재검토) → US10(cron) → Polish.
