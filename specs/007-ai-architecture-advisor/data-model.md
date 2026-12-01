# Data Model: AI 아키텍처 추천·검증 (007)

마이그레이션 0025(프로젝트·커널), 0026(advisor). 시각은 UTC `timestamptz`, 날짜는 `date`(KST 기준). ID는 `uuid(7)`.

## 1. 프로젝트 (taxonomy 모듈, 0025)

### Project `project`

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| division_id | uuid → division | 필수, 하나 |
| code | varchar(20) | `^[A-Z0-9][A-Z0-9-]{1,19}$`, `(division_id, code)` 고유 |
| name | varchar(80) | 필수 |
| description | varchar(500)? | |
| starts_on | date? | |
| ends_on | date? | `ends_on >= starts_on` |
| status | enum `project_status` (`active`, `closed`) | 기본 `active` |
| created_by, created_at, updated_at | | |
| version | int | 낙관적 락(If-Match) |

### ProjectSystem `project_system`

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| project_id | uuid → project | PK 일부, 프로젝트 삭제 없음(종료만) |
| system_id | uuid → system | PK 일부, 다른 부문 시스템 허용(FR-030) |

**규칙**

- 등록·수정·종료: `project.manage` — 관리자, 또는 그 부문의 아키텍트(영역 무관).
- 열람: 그 부문을 읽을 수 있는 사람(001 부문 권한). 영업도 프로젝트 이름·기간·관련 시스템은 본다.
- 종료(`closed`)된 프로젝트는 새 ADR·리뷰·권고에서 고를 수 없지만 기존 연결은 유지되고 목록 필터에는 남는다.
- 시스템이 병합(`merged_into_id`)되면 관련 시스템은 병합 대상으로 옮긴다(기존 시스템 병합 처리에 한 줄 추가).

## 2. 커널: 산출물의 프로젝트 (0025)

`artifact.project_id uuid? → project` (+ 인덱스 `artifact_project_idx`).

- ADR·REV만 값을 가질 수 있다(도메인 규칙 `projectAllowed(type)`; PRN·BSL·CMP에 지정하면 `validation`).
- 프로젝트의 부문이 산출물 부문 중 하나여야 한다(아니면 `validation: 프로젝트 부문이 산출물 부문에 없음`).
- 생성 시 선택, 이후 메타데이터 수정으로 변경·해제. 변경은 감사 `artifact.metadata_updated`에 전후 값.
- 목록 필터 `projectCode`(`{부문}/{코드}` 또는 `none`).

## 3. AI 권고 (advisor 모듈, 0026)

### AiRequest `ai_request`

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK. 화면 표시 ID는 `AI-` + 앞 8자 |
| kind | enum `ai_request_kind` (`advice`, `draft_check`) | |
| requester_id | uuid → app_user | |
| status | enum `ai_request_status` | 아래 상태 전이 |
| failure | enum `ai_failure`? (`timeout`, `provider_error`, `invalid_output`) | `failed`일 때. 검증된 근거 0개는 실패가 아니라 `completed` + `noVerifiedGrounds` |
| requirement_text | text | **가린 뒤**의 요구사항(최대 3만 자). draft_check는 빈 문자열 |
| redactions | jsonb | `{ phone: n, email: n, rrn: n, card: n, account: n, image_unmasked: bool }` |
| division_id | uuid? → division | 확정 범위. `awaiting_scope` 전에는 null 가능 |
| project_id | uuid? → project | |
| system_id | uuid? → system | |
| areas | `architect_area[]` | 관심 영역, 빈 배열 = 전체 |
| proposed_scope | jsonb? | 에이전트 추정 `{ divisionCode, projectCode?, newProject?: {name}, reason }` |
| target_version_id | uuid? → artifact_version | draft_check 대상(REV·ADR draft) |
| input_hash | char(64) | 중복 판정(R11): 가린 요구사항+첨부 지문+범위+대상 |
| regenerate_of | uuid? → ai_request | |
| provider, model | varchar? | 실제 응답한 제공자·모델 |
| prompt_version | varchar(20) | 프롬프트 파일 버전(품질 지표 비교) |
| fallback_used | bool | 기본 false |
| tool_call_count | int | |
| limit_reached | bool | |
| grounds_as_of | timestamptz | 조사 시작 시각(근거 시점) |
| excluded_by_policy | int | 전송 정책으로 뺀 산출물 수 |
| last_progress_at | timestamptz | 5분 넘게 멈추면 읽을 때 `failed(timeout)` |
| started_at, finished_at, created_at | timestamptz | |
| feedback | enum `ai_feedback`? (`helpful`, `not_helpful`) | 요청자만 |
| feedback_comment | varchar(500)? | |
| feedback_at | timestamptz? | |

인덱스: `(requester_id, created_at desc)`(이력·하루 한도), `(target_version_id, created_at desc)`(초안 마지막 점검), `(input_hash, finished_at)`,
`(status) where status in ('queued','running')`.

**상태 전이**

```text
queued → scoping → awaiting_scope → researching → verifying → completed
            └───────(범위 지정됨)────→ researching
어느 단계든 → failed (failure 사유)
awaiting_scope → canceled (요청자 취소)
```

- `awaiting_scope`는 사람 확인 대기라 5분 시간 초과를 적용하지 않는다(7일 뒤 목록에서 "만료"로 표시만).
- `completed`라도 검증된 근거가 0개면 결과에 `noVerifiedGrounds=true`(US2-4). 실패가 아니라 "검증된 근거 없음" 상태로 보인다.

### AiAttachment `ai_attachment`

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| request_id | uuid? → ai_request | 업로드 직후엔 null(요청 전), 요청 생성 시 연결. 24시간 안 연결 안 되면 다음 업로드 때 정리 |
| uploader_id | uuid → app_user | |
| storage_key | varchar | `advisor/{uploader}/{uuid}` |
| file_name | varchar(200) | |
| media_type | enum `ai_media_type` (`pdf`, `docx`, `pptx`, `png`, `jpeg`) | 확장자+매직 바이트 검사 |
| size_bytes | int | ≤ 20MB |
| page_count | int? | PDF 쪽·PPTX 슬라이드·DOCX는 null |
| sha256 | char(64) | 지문(감사) |
| has_images | bool | 이미지 파일, PDF, 그림 든 PPTX·DOCX |
| text_redactions | jsonb | 추출 텍스트의 가림 개수 |
| send_mode | enum `ai_send_mode` (`original`, `masked_text`) | PDF·이미지는 `original` 기본, 사용자가 고름 |
| confirmed_unmasked | bool | 그림 원본 전송 확인(FR-001b) |
| status | enum (`uploaded`, `ready`, `rejected`) | 확인 단계 결과 |
| reject_reason | varchar? | 형식·크기·쪽 수·암호·손상 |
| created_at | timestamptz | |

요청당 최대 5개. 원본 열람은 업로더와 `audit.read` 권한자만(FR-001b).

### AiToolCall `ai_tool_call`

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| request_id | uuid → ai_request | |
| seq | int | `(request_id, seq)` 고유 |
| phase | enum (`scoping`, `research`) | |
| tool | varchar(40) | [contracts/agent-tools.md](contracts/agent-tools.md)의 이름 |
| args | jsonb | 도구 인자(검색어·필터). 요구사항 원문은 넣지 않는다 |
| returned_citations | `text[]` | 이 호출이 돌려준 `CODE@vN` — FR-008의 `seen` 집합 |
| excluded_by_policy | int | |
| truncated | bool | |
| duration_ms | int | |
| error | varchar? | 도구 오류(에이전트에 오류로 돌려줌) |
| created_at | timestamptz | |

### AiAdvice `ai_advice` (kind = advice, 요청당 1행)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| request_id | uuid → ai_request | PK |
| body | jsonb | 검증 후 결과 `advice@1`(아래) |
| citation_total | int | AI가 낸 인용 수 |
| citation_verified | int | 확인된 인용 수 → 확인률 |
| citation_removed | int | 제거된 인용 수(FR-007) |

**`advice@1` 본문**

```text
summary: string(≤600)
scopeNote: string?                       # 근거 부족 안내 등(US1-4)
sections:
  principles | technologies | decisions | similar | risks : Claim[]
Claim:
  key: "P-1" | "T-1" | "D-1" | "S-1" | "R-1" …   # 구역 접두 + 번호, 출처 표시·초안 반영 시 가리킴
  statement: string(≤400)
  rationale: string(≤1200)
  confidence: high | medium | low
  stance: recommend | avoid | consider     # technologies 전용(권장·피해야 함)
  technology: { id?, name }?               # technologies 전용
  basis: baseline | ai_opinion             # technologies: 시스템 판정(FR-003) 여부
  baselineVerdict: { status, item: "BSL-…@vN #n" }?   # 시스템이 붙인 판정, AI 의견과 다르면 conflict=true
  conflict: bool
  scope: { divisionCode, projectCode? }?   # 근거가 어느 부문·프로젝트의 것인지(FR-032)
  citations: Citation[]
  sourceRefs: { attachmentId, page }[]     # 자료 p.N(US1-2)
  grounded: bool                           # verified 인용 ≥ 1
Citation:
  ref: "BSL-TA-0003@v2 #7"
  verdict: verified | superseded | removed
  removedReason: not_found_or_forbidden | not_retrieved | invalid_item | not_approved?   # 화면에는 개수만, 감사·관리자만 사유
  currentVersionNo: int?                   # superseded일 때
```

`removed` 인용은 화면에 링크로 나오지 않는다(개수만). 권한 없음과 존재하지 않음은 같은 사유로 묶는다(존재 여부 비노출, US2-2).

### AiDraftFinding `ai_draft_finding` (kind = draft_check)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| request_id | uuid → ai_request | |
| seq | int | 화면 번호 |
| category | enum (`baseline_conflict`, `missing_ground`, `weak_answer`, `design_mismatch`, `weak_alternatives`) | FR-014 |
| source | enum (`system`, `ai`) | 기준선 어긋남은 `system`(R10) |
| location | varchar(40) | 체크리스트 `C-n`, ADR 구역 키(`context`, `options`, `decision`, `consequences`) |
| message | varchar(800) | |
| citations | jsonb | `Citation[]`(위와 같은 검증) |
| suggested_ground | text? | `missing_ground`일 때 추가할 `CODE@vN`(verified만) |
| resolution | enum (`open`, `applied`, `dismissed`) | 기본 `open` |
| resolved_by, resolved_at | | |

### AiApplication `ai_application` (출처 기록, FR-019)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid | PK |
| request_id | uuid → ai_request | |
| action | enum (`adr_draft_created`, `ground_added`) | |
| target_version_id | uuid → artifact_version | 만든·고친 초안 버전 |
| claim_keys | `text[]` | 옮긴 권고 항목 키 또는 지적 seq |
| citation | text? | 추가한 근거 |
| actor_id, created_at | | |

산출물 이력 화면은 이 행으로 "AI 제안으로 추가(AI-xxxx)" 표시를 붙인다(US5-4).

### AiSettings `ai_settings` (한 행) · AiDivisionPolicy `ai_division_policy`

| 필드 | 타입 | 기본 |
| --- | --- | --- |
| enabled | bool | true |
| primary_provider | enum (`anthropic`, `google`) | `anthropic` |
| primary_model | varchar | `claude-sonnet-5-5` |
| fallback_provider | enum? | null(Gemini 키 설정 시 지정 가능) |
| fallback_model | varchar? | |
| daily_limit | int 1~200 | 20 |
| version, updated_by, updated_at | | If-Match |

`ai_division_policy(division_id PK, external_transfer bool default true, updated_by, updated_at)` — 행이 없으면 허용(FR-010).

제공자 키는 DB에 두지 않는다(환경 변수 `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`). 키가 없는 제공자는 설정 화면에서 고를 수 없다.

## 4. 권한 요약

| 동작 | 누가 |
| --- | --- |
| 권고 요청·초안 점검 | 로그인 사용자. 초안 점검은 그 초안 편집 권한자 |
| 권고 열람 | 요청자 본인, `audit.read`(감사자·관리자). 요청자 권한이 회수되면 본인도 불가(Edge Case) — 열람 시 요청자의 현재 부문 읽기 권한을 다시 확인 |
| 평가 남기기 | 요청자 |
| 품질 지표 | 관리자·아키텍트(원문 없음) |
| AI 설정 | 관리자(`ai.manage`) |
| 프로젝트 관리 | 관리자, 그 부문 아키텍트(`project.manage`) |

## 5. 보관

- 요구사항(가린 텍스트)·결과·조사 기록은 다른 산출물과 같이 보관한다(spec 가정).
- 첨부 원본은 요청에 연결된 동안 보관, 연결 안 된 업로드는 24시간 뒤 정리.
