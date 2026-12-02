---
description: "모든 화면의 AI 채팅 구현 작업 목록"
---

# Tasks: 모든 화면의 AI 채팅 (AI Chat Assistant)

**Input**: `specs/008-ai-chat-assistant/`의 plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: 헌장 원칙 IV에 따라 필수다.

- 결정적 규칙(블록 분할·토큰 추출·판정·대화 요약·한도·경로→맥락·SSE 직렬화): 단위 테스트
- API: 실제 PostgreSQL 통합 테스트(인가 실패·영업·전송 차단·초안 포함). 모델은 각본 모델(007 R14)로 흘린다.
- 화면 흐름: E2E + axe(라이트·다크), `e2e:isolated`, 각본 모델
- 007의 단위·통합·E2E는 회귀로 계속 통과해야 한다(`ai_tool_call`·`AdvisorModel` 포트·AI 설정이 바뀐다).
- 실제 Claude 품질은 자동 테스트 대상이 아니다(`advisor:smoke`, quickstart 수동 확인).

각 스토리의 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.

**Organization**: 사용자 스토리별로 phase를 나눈다.

- 필드 제약은 `data-model.md`의 `Entity.field`를 기준으로 한다.
- 근거는 `research.md`의 R 번호로 적는다.
- 도구·답 규칙은 `contracts/chat-agent.md`, 움직임 수치는 `contracts/ui-motion.md`, API는 `contracts/openapi.yaml`을 따른다.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 다른 파일을 다루고 미완료 작업에 의존하지 않아 병렬로 할 수 있다.
- **[Story]**: US1~US5 (spec.md 사용자 스토리)

## Path Conventions

| 경로 | 내용 |
| --- | --- |
| `apps/api/src/modules/advisor/{domain,application,infrastructure,presentation}/` | advisor 모듈(채팅 포함) |
| `apps/api/prisma/schema/advisor.prisma` | Prisma 스키마 |
| `*.spec.ts` | 단위 테스트, 대상 파일 옆 |
| `apps/api/test/integration/chat.int.spec.ts` | 채팅 통합 테스트 |
| `apps/web/src/features/chat/` | 채팅 화면 |
| `apps/web/e2e/chat.spec.ts` | E2E |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: 흘려 보내기 경로 확인과 뼈대

- [X] T001 SSE 스파이크(R1): 임시 엔드포인트가 1초 간격으로 5개 이벤트를 흘리게 하고, 웹 `proxy.ts` rewrite를 거쳐 로컬(`next dev`·`next start`)에서 이벤트가 하나씩 도착하는지 `curl -N`으로 확인. 버퍼링되면 웹 전달 라우트 안(`apps/web/src/app/api/v1/chat/turns/route.ts`)으로 바꾸고 결과를 기록. 임시 코드는 지운다: `apps/api/src/modules/advisor/presentation/`, `apps/web/src/proxy.ts`
- [X] T002 [P] ADR-0025 "AI 채팅 응답 흘려 보내기"(같은 실행 SSE + `waitUntil` + DB 진행 + 폴링 대체, T001 결과·대안 포함)와 ADR 목록 갱신: `docs/adr/0025-ai-chat-streaming.md`, `docs/adr/README.md`
- [ ] T003 [P] 웹 메시지 `chat` 네임스페이스 뼈대(버튼·메뉴·창·단계·답·맥락·목록·한도·오류 문구): `apps/web/src/messages/ko.json`
- [X] T004 [P] `citationHref`를 `features/advisor/citation-href.ts`에서 `shared/lib/citation-href.ts`로 옮기고 기존 import를 바꾼다(R9): `apps/web/src/shared/lib/citation-href.ts`, `apps/web/src/features/advisor/*`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 스키마·포트·각본 흘림·공통 도메인

**⚠️ CRITICAL**: 이 phase가 끝나기 전에는 스토리 작업을 시작하지 않는다.

### Tests

- [X] T005 [P] 블록 분할·토큰 단위 테스트(R2, data-model `chat@1`)
  - 마크다운을 `ChatBlock.kind`(heading·paragraph·list_item·quote·code)·`ChatBlock.depth`·`ChatBlock.ordered`로 나눔. 코드 블록 안 토큰은 무시
  - `⟦CODE@vN⟧`·`⟦CODE@vN #n⟧`·`⟦의견⟧` 추출, `ChatBlock.text`에서 토큰 제거, 형식이 틀린 토큰은 `malformed`
  - `ChatBlock.grounded`: heading·opinion·30자 이하는 true, 그 밖은 확인된 인용 ≥ 1
  - 파일: `apps/api/src/modules/advisor/domain/chat-blocks.spec.ts`
- [X] T006 [P] 대화 요약 단위 테스트(R5): 문답 ≤ 6이면 요약 없음, 7개부터 앞선 질문(각 120자)·인용 `CODE@vN` 중복 없이 목록, 결정적: `apps/api/src/modules/advisor/domain/chat-history.spec.ts`
- [X] T007 [P] 채팅 한도 단위 테스트(R7): KST 자정 경계, `AiSettings.chatDailyLimit` 기준, `resetsAt` 계산, 진행 중 90초 시간 초과 판정: `apps/api/src/modules/advisor/domain/quota.spec.ts`

### Implementation

- [X] T008 Prisma 스키마와 마이그레이션 `0027_chat`
  - `AiConversation` 전체 필드(data-model `AiConversation.title`·`AiConversation.turnCount`·`AiConversation.lastTurnAt`·`AiConversation.archivedAt`, 인덱스)
  - `AiChatTurn` 전체 필드(data-model `AiChatTurn.status`·`AiChatTurn.failure`·`AiChatTurn.questionText`·`AiChatTurn.redactions`·`AiChatTurn.context`·`AiChatTurn.answerText`·`AiChatTurn.answer`·`AiChatTurn.technologyFacts`·`AiChatTurn.verifiedRate`·`AiChatTurn.removedCitations`·`AiChatTurn.feedback`·`AiChatTurn.promptVersion`·`AiChatTurn.stopRequestedAt`), `(conversation_id, seq)` 유일, 진행 중 부분 유일, `(owner_id, created_at)` 인덱스, CHECK
  - `AiToolCall.requestId` nullable·`AiToolCall.turnId` 추가·`AiAgentPhase`에 `chat`, CHECK `num_nonnulls = 1`, `(turn_id, seq)` 부분 유일
  - `AiSettings.chatDailyLimit`(CHECK 1~500, 기본 50)
  - 부분 인덱스·CHECK는 SQL로 쓰고 `prisma migrate diff`로 드리프트 없음 확인
  - 파일: `apps/api/prisma/schema/advisor.prisma`, `apps/api/prisma/migrations/0027_chat/migration.sql`
- [X] T009 [P] 도메인: 블록 분할·토큰·판정 규칙 `apps/api/src/modules/advisor/domain/chat-blocks.ts`, 대화 요약 `apps/api/src/modules/advisor/domain/chat-history.ts`, 채팅 한도·시간 초과 `apps/api/src/modules/advisor/domain/quota.ts`(T005~T007 통과)
- [X] T010 포트 확장(R6): `AdvisorModel.stream(input: ChatRunInput, sink: ChatSink): Promise<ChatRunResult>`, `ChatSink`(onStep·onStepDone·onDelta), `AbortSignal`, 글 전 실패만 대체: `apps/api/src/modules/advisor/application/ports.ts`
- [X] T011 각본 모델 흘림(R6): 각본에 도구 호출 순서·`deltas`, `#scenario:` 표식(default·ungrounded·provider-down·provider-down-after-text·slow), `next()` 대기열 재사용, 조각 사이 지연 설정: `apps/api/src/modules/advisor/infrastructure/scripted-model.ts`, `apps/api/src/modules/advisor/infrastructure/scripted-scenarios.ts`
- [X] T012 저장소: 대화·질문 생성(`AiConversation.turnCount`·`AiConversation.lastTurnAt` 갱신, `AiChatTurn.seq` 부여), 글 덮어쓰기, 상태 이동(조건부 update), 질문별 도구 호출 기록(`turn_id`), 대화 `seen`(모든 질문 `returned_citations` 합), 한도·동시 진행 조회. 007 `toolCallCount`·`seen`은 `request_id` 기준 그대로: `apps/api/src/modules/advisor/infrastructure/advisor.store.ts`
- [X] T013 AI 설정 `chatDailyLimit`: 서비스 검증(1~500)·`If-Match`·감사 전후 값, DTO·응답 필드: `apps/api/src/modules/advisor/application/settings.service.ts`, `apps/api/src/modules/advisor/presentation/dto/advisor.dto.ts`
- [X] T014 007 회귀: `ai_tool_call` 변경 뒤 advisor 단위·통합(`advisor.int.spec.ts`) 통과 확인, 필요한 저장소 쿼리 수정

**Checkpoint**: 스키마·포트·각본 흘림이 준비됨

---

## Phase 3: User Story 1 - 어느 화면에서든 질문하고 근거가 붙은 답을 받는다 (Priority: P1) 🎯 MVP

**Goal**: AI 버튼 → 채팅 → 질문 → 단계·흘러나오는 답 → 인용 열기, 화면 이동에도 유지

**Independent Test**: quickstart 수동 1~5, 통합 시나리오 1·6(이어 묻기 제외)·7·10·11·13

### Tests for User Story 1

- [X] T015 [P] [US1] 통합 테스트(각본): SSE 이벤트 순서(turn → step·delta → answer), 저장된 `AiChatTurn.answerText`·`AiChatTurn.answer`, 멈춤 → `stopped`·이후 글 저장 없음, 한도 429(`resetsAt`)·권고 한도와 독립, 같은 대화 진행 중 409·사용자 진행 중 3번째 409, AI 끔 503, 90초 지난 진행 중은 읽을 때 `failed(timeout)`, 감사 `chat.answered` after에 질문·답 글 없음: `apps/api/test/integration/chat.int.spec.ts`
- [X] T016 [P] [US1] SSE 직렬화·단계 라벨 단위 테스트(이벤트 이름·JSON·ping, 도구별 한국어 라벨 contracts/ui-motion.md): `apps/api/src/modules/advisor/presentation/chat-sse.spec.ts`, `apps/web/src/features/chat/step-label.spec.ts`

### Implementation for User Story 1

- [X] T017 [US1] 채팅 프롬프트 `CHAT_INSTRUCTIONS`(c1, contracts/chat-agent.md 답 규칙)와 `PROMPT_VERSION` 분리: `apps/api/src/modules/advisor/application/prompts.ts`
- [X] T018 [US1] 접수 서비스: AI 끔·한도·동시 진행 검사, 질문 가림(007 `redaction`, `AiChatTurn.redactions`), 대화 없으면 생성(`AiConversation.title`), 질문 행 `streaming` 생성, 멈춤 요청(`AiChatTurn.stopRequestedAt`), 문제 유형 `ai-busy`: `apps/api/src/modules/advisor/application/chat.service.ts`, `apps/api/src/shared/errors/`
- [X] T019 [US1] 러너(R1·R6): 질문자 `Subject`·설정·전송 정책 로드 → 도구(007 조사 도구 5개, `phase=chat`, 한도 15회·60초) → `model.stream` → 단계 기록·글 400ms/200자 묶음 저장·멈춤 확인 → 완료 시 블록 분할 저장(검증은 US2에서 붙임) → 상태 이동·감사 `chat.answered`/`chat.stopped`/`chat.failed`(R10). 이벤트는 구독자 콜백으로도 넘긴다: `apps/api/src/modules/advisor/application/chat-runner.ts`
- [X] T020 [US1] 질문 상태 조회(본인·`audit.read`, 진행 중 `draftText`·단계, 읽을 때 시간 초과): `apps/api/src/modules/advisor/application/chat.queries.ts`
- [X] T021 [US1] 컨트롤러·DTO: `POST /chat/turns`(SSE 머리·15초 ping·러너를 `BackgroundRunner`로 등록하고 이벤트를 응답에 쓰기, 연결 끊김 무시), `GET /chat/turns/{id}`, `POST /chat/turns/{id}/stop`, 정의되지 않은 필드 거부, openapi 재생성·api-client 재생성: `apps/api/src/modules/advisor/presentation/chat.controller.ts`, `apps/api/src/modules/advisor/presentation/dto/chat.dto.ts`, `apps/api/src/modules/advisor/advisor.module.ts`, `packages/api-client/`
- [ ] T022 [P] [US1] Goo menu(contracts/ui-motion.md 수치, SVG goo 필터, 끌기·모서리 복귀, 알약 토스트, 키보드·Esc·aria, 움직임 줄이기): `apps/web/src/shared/ui/motion/goo-menu.tsx`
- [ ] T023 [P] [US1] Agent steps(Kokonut AI loading MIT 포팅, 시간값 표, 출처 머리말, 우리 토큰 색): `apps/web/src/features/chat/agent-steps.tsx`, `apps/web/src/features/chat/step-label.ts`
- [ ] T024 [P] [US1] Streaming reply(단어 blur 등장 45ms 시차, 캐럿, 닫힌 블록 마크다운, `⟦…⟧` 확인 중 칩, 완료 시 한 번 알림): `apps/web/src/features/chat/streaming-reply.tsx`
- [ ] T025 [US1] SSE 읽기 훅(fetch ReadableStream 파싱, 이벤트별 상태 갱신, 끊기면 `GET /chat/turns/{id}` 1초 폴링, 멈춤): `apps/web/src/features/chat/use-chat-stream.ts`
- [ ] T026 [US1] 채팅 창·도크: 상태 컨텍스트(열림·대화·입력·진행 질문, 화면 이동 유지), 넓은 화면 420px 겹침 창·좁은 화면 전체 시트, 입력란(4,000자·남은 수), 문답 목록, 멈춤 버튼, 버튼 위치 `localStorage`(try/catch), 메뉴 항목 새 권고·권고 이력 이동: `apps/web/src/features/chat/chat-dock.tsx`, `apps/web/src/features/chat/chat-panel.tsx`
- [ ] T027 [US1] 셸 레이아웃에 `ChatDock` 붙이기(`aiEnabled()`일 때만): `apps/web/src/app/(shell)/layout.tsx`
- [ ] T028 [US1] E2E: 홈 → AI 버튼 → 채팅 → 질문 → 단계·답 → 인용 열기 → 다른 화면에서 답 유지 → axe(라이트·다크 셸 목록에 채팅 열린 상태 추가): `apps/web/e2e/chat.spec.ts`, `apps/web/e2e/a11y.spec.ts`

**Checkpoint**: 어느 화면에서든 질문하고 흘러나오는 답을 받는다

---

## Phase 4: User Story 2 - 모든 인용은 실제로 확인된 근거다 (Priority: P1)

**Goal**: 블록별 인용 검증·근거 없음·AI 의견·기준선 판정 줄·영업 결과 수준

**Independent Test**: 통합 시나리오 2·3, quickstart 13

### Tests for User Story 2

- [X] T029 [P] [US2] 통합 테스트(각본 `ungrounded`): 조회하지 않은·권한 밖·초안·없는 항목 인용 → removed 4개(`ChatBlock.citations` verdict·removedReason), 해당 블록 `ChatBlock.grounded=false`, `AiChatTurn.removedCitations`·`AiChatTurn.verifiedRate`; 영업 사용자 도구 결과에 REV 체크리스트 응답·지적 본문 문자열 없음; `check_technologies` 결과가 `AiChatTurn.technologyFacts`에, 금지 기술 언급 블록에 `ChatBlock.technologyVerdicts`: `apps/api/test/integration/chat.int.spec.ts`

### Implementation for User Story 2

- [X] T030 [US2] 답 검증기: 블록마다 007 `CitationVerifier.judge`(seen = 대화 `seen` + 승인 맥락), 지운 토큰 제거, 통계·확인률, `TechnologyService.matchNames`로 블록 기술 판정 붙이기(R3): `apps/api/src/modules/advisor/application/chat-verifier.ts`, `apps/api/src/modules/advisor/application/chat-runner.ts`
- [X] T031 [US2] 응답 모양: removed 인용은 ref 없이 개수만, 현재 볼 수 없게 된 인용은 읽을 때 "볼 권한 없음"으로 가림(Edge Case): `apps/api/src/modules/advisor/application/chat.queries.ts`
- [ ] T032 [P] [US2] 답 렌더: `chat@1` 블록(마크다운 인라인), 인용 칩(판정·`currentVersionNo` 안내·`citationHref`), 근거 없음·AI 의견 표시(글자로도), 지운 인용 수, 확인률, 기준선 판정 줄·"기준선과 다름" 칩: `apps/web/src/features/chat/chat-answer.tsx`

**Checkpoint**: 저장된 답의 인용은 모두 확인된 근거다(SC-003)

---

## Phase 5: User Story 3 - 지금 보고 있는 화면을 맥락으로 묻는다 (Priority: P1)

**Goal**: 경로에서 맥락 칩, 서버가 권한·전송·초안·영업 규칙으로 다시 풀어 넣음

**Independent Test**: quickstart 6~8, 통합 시나리오 4·5

### Tests for User Story 3

- [ ] T033 [P] [US3] 경로→맥락 단위 테스트(research R4 표: `/adrs/[code]?v=`, `/principles|baselines|reviews|compliance/[code](/v/[n])`, `/projects/[id]`, `/systems/[id]/…`, 그 밖 없음, 편집·비교 화면 규칙): `apps/web/src/features/chat/context-from-path.spec.ts`
- [X] T034 [P] [US3] 통합 테스트: `GET /chat/context` 칩(제목·버전·`draft`·`transferBlocked`, 권한 밖 404), 질문 시 모델 입력에 `<context>`(승인본은 seen 포함·인용 확인됨), 초안 맥락은 `draft="true"`·인용은 `not_approved`, 전송 꺼진 부문 맥락은 보내지 않고 `AiChatTurn.context`에 기록, 영업 REV 맥락은 결과 수준, 맥락 4개 422: `apps/api/test/integration/chat.int.spec.ts`

### Implementation for User Story 3

- [X] T035 [US3] 맥락 풀기 서비스(R4): artifact(CODE 또는 CODE@vN → 질문자가 볼 수 있는 버전, 007 `ArtifactDigests`·`DraftCheck.material`), project(`ProjectService`), system(007 `get_system` 모양), 전송 정책·영업 결과 수준, `<context>` 블록 문자열: `apps/api/src/modules/advisor/application/chat-context.ts`
- [X] T036 [US3] 접수·러너에 맥락 연결: 질문마다 다시 풀어 `AiChatTurn.context` 저장(FR-014), 승인 맥락을 seen에 더함, `GET /chat/context` 엔드포인트, api-client 재생성: `apps/api/src/modules/advisor/application/chat.service.ts`, `apps/api/src/modules/advisor/application/chat-runner.ts`, `apps/api/src/modules/advisor/presentation/chat.controller.ts`
- [ ] T037 [US3] 맥락 칩 UI: 경로 규칙 `context-from-path.ts`, 칩(빼기·초안·전송 차단 안내·폐기 상태), 산출물 고르기(기존 전역 검색 API, 최대 3개), 화면 이동 시 칩 갱신: `apps/web/src/features/chat/context-from-path.ts`, `apps/web/src/features/chat/context-chips.tsx`, `apps/web/src/features/chat/chat-panel.tsx`
- [ ] T038 [US3] E2E: ADR 상세 → 맥락 칩 → 질문 → 답에 그 ADR 인용 → 칩 빼기: `apps/web/e2e/chat.spec.ts`

**Checkpoint**: "이 ADR …"로 물을 수 있다

---

## Phase 6: 실제 제공자

**Purpose**: Claude 흘림·대체·멈춤

- [ ] T039 AI SDK 어댑터 `stream()`(R6): `streamText`·`fullStream`의 tool-call·tool-result·text-delta를 `sink`로, 15회에 닿으면 `prepareStep`으로 도구 끄고 글 마무리, 글 전 실패만 대체 제공자, abort·60초 시간 초과, 단위 테스트(가짜 모델 `MockLanguageModelV4` 흘림): `apps/api/src/modules/advisor/infrastructure/ai-sdk-model.ts`, `apps/api/src/modules/advisor/infrastructure/ai-sdk-model.spec.ts`
- [ ] T040 스모크에 채팅 질문 2개(맥락 없음·ADR 맥락) 추가, 첫 단계·첫 글자·완료 시간과 확인률 출력: `apps/api/scripts/advisor-smoke.ts`

---

## Phase 7: User Story 4 - 지난 대화를 다시 열고 이어 간다 (Priority: P2)

**Goal**: 대화 목록·다시 열기·이어 묻기·보관

**Independent Test**: quickstart 9, 통합 시나리오 6·12

### Tests for User Story 4

- [ ] T041 [P] [US4] 통합 테스트: 목록(보관 제외·최근순·`usage`), 대화 상세(그 시점 인용 그대로, 재생성 없음), 7번째 질문 모델 입력에 최근 6개 + `<history_digest>`, 보관 뒤 목록에서 사라지고 감사 `chat.archived`, 남의 대화·질문 404, `audit.read`는 가린 질문(`AiChatTurn.questionText` 원문 아님): `apps/api/test/integration/chat.int.spec.ts`

### Implementation for User Story 4

- [X] T042 [US4] 이어 묻기 입력(contracts/chat-agent.md 순서, `chat-history.ts`), 30개 초과 안내 플래그: `apps/api/src/modules/advisor/application/chat-runner.ts`
- [X] T043 [US4] 목록·상세·보관: 쿼리와 엔드포인트(`GET /chat/conversations`, `GET /chat/conversations/{id}`, `POST /chat/conversations/{id}/archive`), api-client 재생성: `apps/api/src/modules/advisor/application/chat.queries.ts`, `apps/api/src/modules/advisor/application/chat.service.ts`, `apps/api/src/modules/advisor/presentation/chat.controller.ts`
- [ ] T044 [US4] 대화 목록 UI(창 머리에서 펼침, 새 대화, 보관, 다시 열면 진행 중 질문은 폴링으로 이어 보기), 30개 넘으면 새 대화 권고: `apps/web/src/features/chat/conversation-list.tsx`, `apps/web/src/features/chat/chat-panel.tsx`
- [ ] T045 [US4] E2E: 새로 고침 → 목록 → 다시 열기 → 이어 질문 → 보관: `apps/web/e2e/chat.spec.ts`

---

## Phase 8: User Story 5 - 관리자가 채팅 사용을 통제한다 (Priority: P3)

**Goal**: 채팅 한도 설정·기능 끔 숨김·현황 채팅 지표·평가

**Independent Test**: quickstart 11·12, 통합 시나리오 16

### Tests for User Story 5

- [ ] T046 [P] [US5] 통합 테스트: `AiSettings.chatDailyLimit` 범위(0·501 거부)·`If-Match`·감사 전후 값, 지표 `chat` 묶음 값, 평가 저장(`AiChatTurn.feedback`, 본인만): `apps/api/test/integration/chat.int.spec.ts`

### Implementation for User Story 5

- [ ] T047 [US5] 지표 채팅 묶음(R10)과 평가 엔드포인트 `PUT /chat/turns/{id}/feedback`, api-client 재생성: `apps/api/src/modules/advisor/application/metrics.ts`, `apps/api/src/modules/advisor/application/chat.service.ts`, `apps/api/src/modules/advisor/presentation/chat.controller.ts`
- [ ] T048 [P] [US5] AI 설정 화면에 "사용자별 하루 채팅 질문 수" 스테퍼(1~500), 현황에 채팅 묶음: `apps/web/src/features/advisor/settings-form.tsx`, `apps/web/src/features/advisor/metrics-view.tsx`
- [ ] T049 [P] [US5] 답 평가 버튼(도움됨·도움 안 됨), 한도 소진·기능 꺼짐 시 Goo menu 알약 안내: `apps/web/src/features/chat/chat-answer.tsx`, `apps/web/src/features/chat/chat-dock.tsx`
- [ ] T050 [US5] E2E: 관리자 채팅 한도 1 → 두 번째 질문 거부 안내 → 되돌림, AI 끔 → 버튼 없음(007 기능 끔 테스트에 채팅 버튼 확인 추가): `apps/web/e2e/chat.spec.ts`, `apps/web/e2e/advisor.spec.ts`

---

## Phase 9: Polish & Cross-Cutting Concerns

- [ ] T051 [P] 접근성 점검: 메뉴 키보드(Tab·Enter·Esc·포커스 복귀), 단계 `<output>`, 답 완료 한 번 알림, 움직임 줄이기에서 거품·흘림·물결 없음, 다크 명암: `apps/web/src/features/chat/`, `apps/web/src/shared/ui/motion/goo-menu.tsx`
- [ ] T052 [P] 문구 다듬기·한국어 검토(ko.json `chat`), 빈 상태(첫 대화 안내 예시 질문 3개): `apps/web/src/messages/ko.json`, `apps/web/src/features/chat/chat-panel.tsx`
- [ ] T053 [P] 계약 정리: 구현 차이를 `contracts/openapi.yaml` 머리에 기록, `contracts/chat-agent.md` 프롬프트 버전: `specs/008-ai-chat-assistant/contracts/`
- [ ] T054 전체 회귀: api 단위·통합, web 단위, E2E 전체(`e2e:isolated`), 타입·린트
- [ ] T055 quickstart 성능 기록(첫 단계·첫 글자·완료 p95·SSE 프록시 통과) — 실제 Claude 스모크 결과: `specs/008-ai-chat-assistant/quickstart.md`
- [ ] T056 운영 반영(사용자 승인 뒤): 운영 DB에 0027 적용·`migrate diff` 확인, 007·008 순서로 `main` rebase·fast-forward, 배포 후 Vercel에서 SSE 확인, quickstart에 기록
- [ ] T057 quickstart 수동 확인 1~14(실제 Claude, 사용자 작업)

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup(1) → Foundational(2) → US1(3) → US2(4)·US3(5) → 실제 제공자(6) → US4(7) → US5(8) → Polish(9)
- T001 스파이크 결과가 T021(컨트롤러)·T025(SSE 훅)의 방식을 정한다.
- US2·US3은 US1의 러너·화면 위에 붙는다(서로는 독립, 같은 파일 `chat-runner.ts`를 만지므로 순서대로).
- US4는 US1의 대화 저장 위, US5는 독립적이나 화면 안내는 US1 도크 위.

### Within Each User Story

- 테스트 먼저(실패 확인) → 도메인·서비스 → 엔드포인트·api-client → 화면 → E2E

### Parallel Opportunities

- Setup: T002·T003·T004
- Foundational 테스트: T005·T006·T007, 구현 T009는 T008과 병렬
- US1: T022(Goo menu)·T023(단계)·T024(흘림)는 서로·API 작업과 병렬
- US2 T032(렌더)는 T030과 병렬, US3 T033은 API 작업과 병렬
- US5: T048·T049 병렬

## Parallel Example: User Story 1

```text
Task: "T022 Goo menu in apps/web/src/shared/ui/motion/goo-menu.tsx"
Task: "T023 Agent steps in apps/web/src/features/chat/agent-steps.tsx"
Task: "T024 Streaming reply in apps/web/src/features/chat/streaming-reply.tsx"
Task: "T018 접수 서비스 in apps/api/src/modules/advisor/application/chat.service.ts"
```

## Implementation Strategy

### MVP First

1. Setup + Foundational(스파이크로 흘림 경로 확정)
2. US1 + US2: 어디서든 질문 → 흘러나오는 답 → 확인된 인용(각본 모델로 E2E)
3. **STOP and VALIDATE**: quickstart 1~5, 통합 1·2

### Incremental Delivery

1. US3 화면 맥락 → "이 ADR" 질문
2. 실제 제공자 → 스모크로 첫 글자·완료 시간 확인
3. US4 대화 이어 보기 → US5 운영 통제
4. Polish → 운영 반영(사용자 승인)
