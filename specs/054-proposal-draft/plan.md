# 054 구현 계획

명세: [spec.md](spec.md). 기존 권고 파이프라인(요청 → 실행기 → 단계 → 저장 → 화면)에 요청 종류 하나를 더한다. 기존 사전영업·RFP 권고 동작은 바꾸지 않는다.

## 설계 요지

| 정할 것 | 결정 | 이유 |
| --- | --- | --- |
| 요청 구분 | `AiRequestKind`에 `proposal`, `AiAdviceStage`에 `proposal`을 더한다 | 실행기(`agent-runner.ts`)가 kind로 갈라진다. 목록·배지는 stage를 쓴다 |
| 결과 저장 | 새 표 `ai_proposal`(골격·추적표·가정·확인 사항·결정·지적)과 `ai_proposal_section`(장별 판) | `ai_advice.body`(advice@1 주장 목록)와 모양이 다르다. 장 다시 쓰기에 판이 필요하다 |
| RFP 입력 | 새 표 `ai_request_document`(요청 ↔ 프로젝트 문서 판, 전송 방식). 읽기는 첨부와 같은 추출·가림 경로 | 같은 비공개 저장소(ADR-0024)를 쓰므로 바이트만 다른 곳에서 읽으면 된다 |
| 인용 | 본문 토큰 `⟦…⟧`은 채팅 검증기(`chat-verifier.ts`)를 재사용한다. `⟦RFP p.N⟧`·`⟦가정 A-n⟧`만 새로 검사한다 | 승인본 확인·없는 인용 제거 규칙이 이미 있다 |
| 제약 목록 | 모델 도구로 찾게 하지 않고 서버가 미리 모아 프롬프트에 넣는다(고객사 → 부문 → 전사 공통, 승인본) | 제약은 빠지면 안 된다. 찾기에 맡기면 빠진다 |
| 참고 사례 | 장 쓰기 단계에 기존 조사 도구(`search_artifacts`·`get_artifact`·`get_project`)를 준다. 인용이 이 프로젝트·고객사 밖이면 `reference: true`로 저장한다 | 지난 프로젝트 기록이 있으면 쓰고, 없으면 그냥 쓴다. 도구 호출 수 상한은 장마다 6 |
| 요구사항 보완 | 고객사 범위 원칙 이름의 `^\[([^\]]+)\]`을 요구사항 번호로 읽어 골격 결과와 합친다 | 명세 2-1 |
| 실행 시간 | 골격 → 장 병렬(동시 4) → 점검. 장마다 끝나는 대로 저장한다. 시간 안에 못 쓴 장은 `failed`로 두고 "다시 쓰기"로 채운다 | Vercel 백그라운드 최대 300초(ADR-0023) |
| 기준선 대조 | 장 제출에 쓴 기술(이름·버전)을 함께 받고, `TechnologyReview`로 시스템이 판정한다 | 모델 판단이 아니라 기존 기준선 판정을 쓴다 |

## 단계

### 1. 데이터·도메인 (api)

- 마이그레이션 `0044_proposal_draft`
  - enum 추가: `AiRequestKind.proposal`, `AiAdviceStage.proposal`, `AiAgentPhase.proposal`
  - `ai_request_document`: request_id, document_id(판), send_mode, confirmed_unmasked
  - `ai_proposal`: request_id PK, outline, matrix, assumptions, questions, decisions, findings(jsonb), strategy_note
  - `ai_proposal_section`: request_id, key, revision, title, body, requirement_ids[], technologies(jsonb), citation 통계, instruction, status(`ready`·`failed`), created_by, created_at. unique(request_id, key, revision)
- `domain/proposal.ts`
  - 제출 스키마(zod): `submit_outline`(요구사항·관심사·핵심 결정·가정·확인 사항), `submit_section`(제목·본문·요구사항 번호·기술·추적표 행), `submit_proposal_findings`
  - 토큰 해석: `⟦CODE@vN …⟧`, `⟦RFP p.N⟧`, `⟦가정 A-n⟧`
  - 내보내기: 토큰을 `(ADR-0002)`·`(RFP p.12)`·`(가정 A-3)`로 바꾼 마크다운, 추적표 CSV
  - 입력 해시: 문서 sha256·판, 메모, basedOn, `PROPOSAL_PROMPT_VERSION`

### 2. RFP 입력 (api)

- `AttachmentsService.parts`에서 "바이트 읽기"를 떼어 낸다. 출처는 AI 첨부와 프로젝트 문서 둘이다. 추출(`readPdf`·`readDocx`·`readPptx`)·가림·원본 전송 동의 규칙은 그대로 쓴다.
- 요청을 만들 때 다음을 확인한다.
  - 문서가 그 프로젝트의 것인지
  - 보관되지 않은 판인지
  - RFP·기타 종류인지
  - 1~3개인지
- 감사 `project_document.sent_to_ai`(문서 id·판·전송 방식)

### 3. 실행 (api)

- `application/agent/proposal-step.ts`
  1. **골격**: 지시문 `PROPOSAL_OUTLINE`, 입력은 문서·메모·이어가기·제약 목록. 끝나면 요구사항 번호를 보완하고 저장한다.
  2. **장**: 개요 + 관심사마다 `PROPOSAL_SECTION`. 동시 4개로 돌리고 장마다 인용을 검증한 뒤 저장한다.
  3. **점검**
     - 시스템 계산: `baseline_conflict`(TechnologyReview), `uncovered`(추적표)
     - 모델 지적: `principle_conflict`·`adr_conflict`·`unsupported_fact`. 장 본문과 제약 목록을 주고 `PROPOSAL_CHECK`로 받는다.
- `application/proposal-constraints.ts`: 승인 원칙(하지 않는다·이렇게 한다), 기준선 항목(금지·퇴출), 승인 ADR 결정을 고객사 → 부문 → 공통 순으로 모은다. 길이 상한을 넘으면 공통부터 줄인다.
- `prompts.ts`에 `PROPOSAL_PROMPT_VERSION`과 지시문 셋을 둔다. 근거 규칙은 명세 4다. 해법 서술은 인용 없이 쓰고, 회사 사실은 인용이 필수다.
- `agent-runner.ts` 분기에 `proposal`을 더한다.
- 각본 모델(`scripted-scenarios.ts`)에 `proposal` 시나리오를 더한다. 테스트·로컬용이다.

### 4. 장 다시 쓰기·내보내기 (api)

- `POST /advisor/requests/{id}/proposal/sections/{key}/rewrite`: 새 판을 만들고, 그 장만 다시 쓴 뒤 그 장만 다시 점검한다. 다른 장의 지적은 둔다. 짧은 백그라운드 실행 1회다.
- `GET /advisor/requests/{id}/proposal`, `GET …/proposal/export?format=md|csv&section=`
- 감사: `proposal.section_rewritten`, `proposal.exported`
- 권한(`request-access.ts`)
  - 만들기·다시 쓰기: 프로젝트 문서를 올릴 수 있는 사람과 그 부문 영업
  - 보기: 프로젝트를 볼 수 있는 사람
- OpenAPI 다시 생성: `apps/api/src/openapi.json`, `packages/api-client`

### 5. 화면 (web)

- `stage-picker.tsx`: "제안 초안"을 더한다. 고르면 프로젝트가 필수이고 문서 고르기가 나온다(`project-document-picker.tsx`, 새로 만듦).
- `features/advisor/proposal/`
  - `proposal-view.tsx`: 장 목록 · 본문 · 지적 패널
  - `proposal-section.tsx`: 마크다운. 기존 렌더러에 토큰 칩과 머메이드를 더한다.
  - `requirement-matrix.tsx`: 요약과 표
  - `rewrite-dialog.tsx`
  - `export-menu.tsx`
- 요청 화면은 kind가 `proposal`이면 A2UI 배치 대신 `proposal-view`를 그린다.
- 프로젝트 화면 AI 칸에 제안 초안 목록을 보인다.

### 6. 테스트

- api 단위
  - 토큰 해석·내보내기 변환·CSV
  - 요구사항 번호 보완
  - 제약 목록 순서·자르기
  - 점검의 기준선 판정
- api 통합(`advisor.int.spec.ts` 옆에 `proposal.int.spec.ts`), 각본 모델로 돌린다.
  - 만들기 → 완료
  - 문서 권한·종류 거부
  - 영업 만들기 허용, 수행팀 비PM 거부
  - 장 다시 쓰기 → 판 증가·지적 갱신
  - 내보내기 토큰 변환
  - 감사 기록
- web 단위: 토큰 칩 렌더, 추적표 요약 수
- e2e 1개: 제안 초안을 만들고 결과를 보고 마크다운을 내보낸다(각본 모델).

### 7. 문서

- 사용자 안내 `09-ai-advisor.md`에 "제안 초안" 절을 더한다.
- ADR-0031 "제안 초안은 근거 규칙을 달리한다": 해법 서술은 인용 없이, 회사 사실은 인용 필수, 제약은 서버가 준다.

## 위험

- **300초 안에 다 못 씀**: 관심사 10개면 넘을 수 있다. 장별 저장과 `failed` 장 다시 쓰기로 막는다. 길면 관심사 상한을 8로 낮춘다.
- **원본 PDF 전송 비용·기밀**: 기본 전송 방식을 "가린 글"로 둔다. 원본은 이미지·표가 중요할 때 동의를 받고 보낸다(기존 규칙).
- **장끼리 어긋남**: 모든 장에 골격의 핵심 결정을 같은 블록으로 넣는다. 점검에서 `adr_conflict`처럼 핵심 결정과 다른 장을 지적한다.

## 확인 방법

- `pnpm typecheck && pnpm lint && pnpm test && pnpm test:int`
- 로컬 실제 모델: 로컬 시뮬레이션 프로젝트에 RFP 문서를 골라 만들어 보고, 다음을 눈으로 본다.
  - 장 본문이 제안서에 옮길 만한지
  - 추적표의 범위 밖 판정
  - 점검 지적(예: Active-X, Lift & Shift)
