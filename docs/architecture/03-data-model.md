# 03. 데이터 모델

[← 목차](README.md)

스키마 원천: `apps/api/prisma/schema/*.prisma`(영역별 파일 15개), 마이그레이션: `apps/api/prisma/migrations/0001~0032`.
모든 ID는 앱에서 만드는 UUIDv7이다(감사 `audit_entry.id`만 bigserial). 시각은 `timestamptz`(UTC 저장, 화면은 KST).

## 1. 산출물 커널과 버전 모델

```mermaid
erDiagram
  artifact ||--|{ artifact_version : "버전 1..n"
  artifact ||--|{ artifact_division : "부문 1개 이상"
  division ||--o{ artifact_division : "연결"
  artifact_version ||--o{ artifact_reference : "from (버전에서)"
  artifact ||--o{ artifact_reference : "to (산출물 + to_version_no)"
  artifact_version ||--o{ artifact_participant : "작성·검토 참여자"
  artifact_version ||--o{ artifact_version_editor : "공동 편집자"
  artifact_version ||--o{ artifact_review_request : "검토 요청"
  artifact_review_request ||--|{ artifact_reviewer : "검토자(stage)"
  artifact_version ||--o{ artifact_comment : "버전 댓글"
  artifact ||--o{ artifact_term : "분류"
  artifact ||--o{ artifact_tag : "태그"
  project ||--o{ artifact : "ADR·REV만"

  artifact {
    uuid id PK
    string code UK "PRN-AA-0001 등"
    enum type "PRN BSL ADR REV CMP"
    enum architect_area "AA TA DA (nullable)"
    uuid author_id
    uuid owner_id
    enum lifecycle "active deprecated"
    int latest_version_no
    int approved_version_no
    string search_text "검색용(pg_trgm)"
    int version "낙관적 락"
  }
  artifact_version {
    uuid id PK
    int version_no
    enum status "draft in_review approved rejected waived superseded deprecated"
    string title
    string summary
    json body
    string body_schema "principle@2 baseline@1 adr@1 rev@1 cmp@1"
    timestamptz approved_at
    timestamptz needs_review_since
    int version "낙관적 락"
  }
  artifact_reference {
    uuid id PK
    uuid from_version_id FK
    uuid to_artifact_id FK
    int to_version_no "고정 인용"
    enum relation "grounds applies supersedes relates extends evidence"
    bool needs_review
  }
```

### 커널 규칙과 DB 강제

| 규칙 | 앱(도메인) | DB(마이그레이션) |
| --- | --- | --- |
| 승인본 본문 불변 | `ArtifactKernel.editDraft`는 초안만 고침, 개정은 `revise`로 새 버전 | 0002 트리거 `artifact_version_body_immutable`: `approved_at`이 있는 버전의 title·summary·body·body_schema 변경 거부 |
| 물리 삭제 금지 | 폐기는 `deprecate`(lifecycle) | 0002 트리거 `artifact_no_delete`, `artifact_version_no_delete` |
| 부문 1개 이상, `COMMON` 단독 | `normalizeDivisions` | 0010 지연 제약 트리거 `artifact_division_check`(커밋 시점 검사) |
| 댓글 수정·물리 삭제 금지(해결 표시, 063 작성자 삭제 표시만) | `CommentsService` | 0012·0046 트리거 `artifact_comment_guard` |
| 동시 수정 | `version` 컬럼 조건부 갱신, 실패 시 409 `conflict`. 메타데이터·설정 PATCH는 `If-Match`(ETag) | — |
| 버전 고정 참조 | `artifact_reference.to_version_no` | 유일 `(from_version_id, to_artifact_id, relation)` |
| 재검토 전파 | 새 버전 승인 → `EventBus('artifact.version_approved')` → `OnVersionApproved`가 하위 참조 `needs_review` + 승인본 `needs_review_since` + 담당자 할 일 | — |

### 본문 형식(`body_schema`)

본문은 JSON이고, 영역 모듈의 domain이 zod 스키마로 검증한다. 판이 바뀌어도 기존 버전은 원래 판으로 남는다.

| 유형 | 판 | 정의 위치(모듈 domain) |
| --- | --- | --- |
| PRN | `principle@1`(TOGAF: 이름·서술·근거·시사점), `principle@2`(010 실행형) | principles |
| BSL | `baseline@1`(개요 + 항목은 `baseline_item` 행) | baselines |
| ADR | `adr@1`(배경·동인·대안·결정·결과·기술·시스템·근거) | decisions |
| REV | `rev@1`(체크리스트 응답·설계 요약·사용 기술·결과) | gate-reviews |
| CMP | `cmp@1`(평가 항목 `K-n`·기준선 대조 `B-n`·판정) | compliance |

AI 쪽 저장 판: `advice@2`(권고 — 047에서 구역·근거 등급·충족도·관심사·가정 대조 추가, `advice@1`은 읽을 때 맞춤), `chat@1`(채팅 블록).

## 2. 영역별 엔터티

### 2.1 신원·인증·감사·할 일

```mermaid
erDiagram
  org_unit ||--o{ team : "연결"
  team ||--o{ app_user : "소속"
  app_user ||--o{ role_assignment : "역할 부여"
  division ||--o{ role_assignment : "부문(전역 역할은 null)"
  app_user ||--o{ session : "연결"
  app_user ||--o{ auth_identity : "로그인 수단(email, 향후 google)"
  app_user ||--o{ work_item : "할 일 담당"
  work_item ||--o{ notification : "연결"

  app_user {
    uuid id PK
    citext email UK
    bytes phone_cipher "AES-256-GCM"
    string phone_last4 "표시용 끝 4자리"
    enum status
  }
  role_assignment {
    enum role "admin architect common_dev delivery sales auditor"
    enum architect_area
    uuid division_id
    timestamptz revoked_at "회수(삭제 아님)"
  }
  session {
    bytes token_hash "SHA-256"
    timestamptz expires_at
    timestamptz last_seen_at
    timestamptz revoked_at
  }
  verification_code {
    string purpose "signup login"
    string channel "email sms"
    bytes code_hmac
  }
  audit_entry {
    bigint id PK
    timestamptz occurred_at
    uuid actor_id
    string action
    string target_type
    json before
    json after
    string trace_id
    inet ip
  }
```

`verification_code`·`captured_mail`(개발용 메일 보관)·`audit_entry`는 다른 테이블과 FK가 없다.
`audit_entry`는 0001에서 UPDATE·DELETE·TRUNCATE 트리거로 막고, 앱 역할 `app_rw`의 UPDATE·DELETE·TRUNCATE 권한도 회수한다(이중 장치).

### 2.2 분류·기술·시스템·프로젝트

```mermaid
erDiagram
  taxonomy_term ||--o{ taxonomy_term : "상위-하위(2단계)"
  taxonomy_term ||--o{ technology : "기본 카테고리"
  technology ||--o{ technology_relation : "from/to"
  technology ||--o{ technology : "병합(merged_into)"
  division ||--o{ system : "연결"
  system ||--o{ system : "병합"
  division ||--o{ project : "연결"
  project ||--o{ project_system : "연결"
  system ||--o{ project_system : "연결"
  project ||--o{ project_gate_plan : "게이트별 계획 기한(012)"
  review_gate ||--o{ project_gate_plan : "연결"
  app_user ||--o{ project : "리드 아키텍트·PM"
```

기술·시스템은 지우지 않고 `active`/병합으로 정리한다. 같은 기술 판정은 `normalized_name`·`normalized_aliases`로 한다.

### 2.3 원칙·기준선·ADR

```mermaid
erDiagram
  artifact ||--o| principle : "PRN"
  artifact ||--o| baseline : "BSL"
  artifact ||--o| adr : "ADR"
  artifact_version ||--o{ baseline_item : "기준 항목 n"
  technology ||--o{ baseline_item : "연결"
  taxonomy_term ||--o{ baseline_item : "카테고리"
  artifact_version ||--o{ adr_ground_item : "근거 항목"
  artifact_reference ||--o{ adr_ground_item : "연결"
  artifact_version ||--o{ adr_technology : "관련 기술"
  artifact_version ||--o{ adr_system : "대상 시스템"
  technology ||--o{ adr_technology : "연결"
  system ||--o{ adr_system : "연결"

  baseline_item {
    int item_no
    string min_version
    string max_version
    date sunset_on "퇴출 기한"
    int replacement_no
  }
```

- 원칙·기준선은 대체 산출물(`replaced_by_artifact_id`), ADR은 `superseded_by_artifact_id`를 가진다.
- `baseline_sunset_notice`는 퇴출 기한 경과 알림을 한 번만 보내기 위한 기록이다.
- `adr_technology`·`adr_system`은 조회용 행(본문 JSON에서 파생)이다.

### 2.4 아키텍처 리뷰 (005)

```mermaid
erDiagram
  review_gate ||--o{ review_checklist_version : "체크리스트 틀(버전)"
  review_gate ||--o{ review_approval_line_version : "결재선 틀(버전)"
  system ||--o{ review_cycle : "회차"
  review_cycle ||--o{ review : "연결"
  review_gate ||--o{ review : "연결"
  artifact ||--o| review : "REV"
  artifact_version ||--o{ review_ground_item : "연결"
  review ||--o{ review_finding : "지적 F-n"
  review_finding ||--o{ review_finding_event : "조치 이력"
```

게이트는 지우지 않고 사용 중지만 한다. 체크리스트·결재선 틀은 버전으로 고정되어 리뷰가 만들어질 때의 판을 가리킨다.

### 2.5 컴플라이언스 (006)

```mermaid
erDiagram
  compliance_template ||--o{ compliance_template_version : "평가표(버전)"
  compliance_template ||--o{ compliance_approval_line_version : "결재선 틀(버전)"
  compliance_template ||--o{ compliance_campaign : "연결"
  compliance_campaign ||--o{ compliance_campaign_target : "대상 시스템"
  compliance_campaign |o--o{ compliance_assessment : "회차 평가(수시 평가는 null)"
  artifact ||--o| compliance_assessment : "CMP"
  system ||--o{ compliance_assessment : "연결"
  artifact_version ||--o| compliance_version : "평가 버전 확장"
  compliance_version ||--o{ compliance_ground_item : "근거"
  compliance_version ||--o{ compliance_citation : "증빙 인용"
  compliance_version ||--o{ compliance_judgment : "항목 판정"
  compliance_version ||--o{ compliance_judgment_ground : "연결"
  compliance_assessment ||--o{ compliance_exception : "예외(만료 추적)"
  compliance_assessment ||--o{ compliance_action : "시정 조치 A-n"
  compliance_action ||--o{ compliance_action_event : "연결"
```

회차를 시작하면 평가표·결재선 틀 버전이 회차에 고정되고(`template_version_id`, `line_version_id`), 대상마다 평가가 만들어진다.

### 2.6 AI (007~011)

```mermaid
erDiagram
  ai_request ||--o{ ai_tool_call : "도구 호출 기록"
  ai_request ||--o| ai_advice : "검증된 권고(advice@2)"
  ai_request ||--o| ai_advice_surface : "A2UI 배치"
  ai_request ||--o{ ai_draft_finding : "초안 점검 지적"
  ai_request ||--o{ ai_attachment : "첨부 메타데이터"
  ai_request ||--o{ ai_application : "권고 → 산출물 반영 기록"
  ai_request ||--o{ ai_request : "다시 만들기"
  ai_request ||--o{ ai_request : "사전영업 → RFP 이어가기(based_on)"
  ai_request ||--o{ ai_request_system : "현행 시스템(최대 5)"
  system ||--o{ ai_request_system : "연결"
  artifact_version ||--o{ ai_request : "초안 점검 대상"
  ai_conversation ||--|{ ai_chat_turn : "연결"
  ai_chat_turn ||--o{ ai_tool_call : "연결"
  division ||--o| ai_division_policy : "외부 전송 허용 여부"

  ai_request {
    enum kind "advice draft_check"
    enum stage "presales rfp"
    enum status "queued scoping awaiting_scope researching verifying completed failed canceled"
    string requirement_text "가린 뒤 저장"
    json redactions "가림 개수"
    string input_hash "재사용 판정"
    timestamptz last_progress_at
  }
  ai_settings {
    bool enabled
    enum primary_provider "anthropic google"
    string primary_model
    int daily_limit
    int chat_daily_limit
    bool layout_enabled
    bool judge_claims
  }
```

- `ai_settings`는 단일 행(id=1)이고 제공자 키는 DB에 두지 않는다(환경 변수만).
- `ai_judgment`(판정 호출 지표), `ai_draft_score`(ADR 점검 항목별 점수), `ai_compliance_suggestion`(사전 판정 제안)은 011에서 추가됐다.
- `ai_tool_call`은 `request_id`·`turn_id` 중 정확히 하나를 가진다(CHECK).

## 3. 마이그레이션 0001~0032

| # | 이름 | spec | 요약 |
| --- | --- | --- | --- |
| 0001 | foundation | 001 | 확장 `citext`·`pg_trgm`, `audit_entry`(불변 트리거), `auth_identity`, `division`, `app_user`, `role_assignment`, `session`, `work_item`, `notification`, `app_rw` 권한 |
| 0002 | artifacts | 001 | 커널: `artifact`, `artifact_version`(승인본 불변 트리거), `artifact_participant`, `artifact_reference`, `id_counter`, 삭제 금지 트리거 |
| 0003 | auth | 001 | `verification_code`, `captured_mail` |
| 0004 | org | 001 | 조직 `org_unit`·`team`(가입 시 소속, 권한과 무관) |
| 0005 | org_defaults | 001 | 조직 ID 기본값 제거(앱에서 UUIDv7) |
| 0006 | sms_channel | 001 | 코드 채널(이메일·문자), 휴대폰 번호 암호문 컬럼(ADR-0013) |
| 0007 | supabase_hardening | 001 | `anon`·`authenticated`의 public 권한·기본 권한 회수(ADR-0014) |
| 0008 | taxonomy | 001 | `taxonomy_term`, `tag`, `artifact_term`, `artifact_tag` |
| 0009 | taxonomy_delete_unused | 001 | 쓰이지 않은 분류 값은 삭제 허용(붙은 값은 FK RESTRICT) |
| 0010 | artifact_divisions | 002 | `artifact_division`(부문 집합, ADR-0019), 지연 제약 트리거 |
| 0011 | artifact_search_text | 002 | `artifact.search_text`·`approved_text` + GIN trigram 인덱스 |
| 0012 | artifact_comments | 002 | `artifact_comment`(수정·삭제 금지 트리거) |
| 0013 | principles | 002 | `principle`, 원칙 전용 편집자·검토 요청·검토자 테이블 |
| 0014 | review_workflow | 003 | 검토 테이블을 `artifact_*`로 이름 변경(공통 모듈, ADR-0020) |
| 0015 | kernel_extends_anchor | 003 | 참조 관계 `extends`, 댓글 `anchor` |
| 0016 | technology | 003 | 공유 기술 목록 `technology` |
| 0017 | baselines | 003 | `baseline`, `baseline_item`, `baseline_sunset_notice`, 기존 BSL 본문 `baseline@1` 변환(일회성) |
| 0018 | taxonomy_hierarchy_relations | 003 | 기술 카테고리 2단계·스펙 틀, `technology_relation` |
| 0019 | system | 004 | 대상 시스템 목록 `system` |
| 0020 | decisions | 004 | `adr`, `adr_ground_item`, `adr_technology`, `adr_system` |
| 0021 | review_stage | 005 | `artifact_reviewer.stage`(단계 결재, ADR-0022) |
| 0022 | gate_reviews | 005 | `review_gate`, 체크리스트·결재선 틀 버전, `review_cycle`, `review`, `review_ground_item`, `review_finding`, `review_finding_event` |
| 0023 | reference_evidence | 006 | 참조 관계 `evidence` |
| 0024 | compliance | 006 | 컴플라이언스 14개 테이블(템플릿·회차·평가·판정·예외·시정 조치 등) |
| 0025 | projects | 007 | `project`, `project_system`, `artifact.project_id` |
| 0026 | advisor | 007 | `ai_request`, `ai_attachment`, `ai_tool_call`, `ai_advice`, `ai_draft_finding`, `ai_application`, `ai_settings`, `ai_division_policy` |
| 0027 | chat | 008 | `ai_conversation`, `ai_chat_turn`, `ai_tool_call.turn_id`, `chat_daily_limit` |
| 0028 | advice_surface | 009 | `ai_advice_surface`, `layout_enabled` |
| 0029 | calibrated_judgments | 011 | `ai_settings` 판정 기능 스위치 4개 |
| 0030 | judgment_log | 011 | `ai_judgment`(판정 호출 지표) |
| 0031 | compliance_suggestions | 011 | `ai_draft_score`, `ai_compliance_suggestion` |
| 0032 | project_hub | 012 | `project.phase`·`lead_architect_id`·`pm_id`, `project_gate_plan` |

새 테이블의 `app_rw` 권한은 0001의 `ALTER DEFAULT PRIVILEGES`로 자동 부여된다(소유자 역할로 마이그레이션할 때).
