# Data Model: 모든 화면의 AI 채팅 (008)

마이그레이션 `0027_chat` 하나. 007 `advisor.prisma`에 모델을 더하고 `ai_tool_call`·`ai_settings`를 넓힌다. 모든 시각은 UTC 저장, KST 표시.
삭제하지 않는다(헌장 I). 보관은 표시만 숨긴다.

## AiConversation (`ai_conversation`)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid v7 | PK |
| ownerId | uuid → user | 대화 주인. 본인·감사 권한자만 읽기(FR-017) |
| title | varchar(80) | 첫 질문(가린 글)의 앞 60자 + "…". 첫 질문 저장 때 정함 |
| turnCount | int ≥ 0 | 질문 수(목록·30개 권고 표시용) |
| lastTurnAt | timestamptz | 마지막 질문 접수 시각. 목록 정렬 |
| archivedAt | timestamptz? | 보관 시각. null이면 목록에 보임 |
| createdAt | timestamptz | |

인덱스: `(owner_id, archived_at, last_turn_at desc)`.

## AiChatTurn (`ai_chat_turn`)

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| id | uuid v7 | PK |
| conversationId | uuid → ai_conversation | |
| ownerId | uuid → user | 대화 주인과 같음(한도 조회 인덱스용 반복) |
| seq | int ≥ 1 | 대화 안 순서. `(conversation_id, seq)` 유일 |
| status | enum `streaming`·`completed`·`stopped`·`failed` | 전이는 아래 |
| failure | `AiFailure`? | 007 enum 재사용(`timeout`·`provider_error`·`invalid_output`·`disabled`) |
| questionText | text ≤ 4,000 | 원문. 화면은 본인에게만 원문, 그 밖(감사자)에는 가린 글(FR-019, 007 FR-011과 같은 방식) |
| redactions | jsonb | 가림 종류별 개수 `{ phone, email, rrn, card, account }` |
| context | jsonb | `ChatContextRef[]` ≤ 3: `{ kind: 'artifact'|'project'|'system', ref, versionNo?, draft: boolean, title }` — 질문 때 서버가 다시 푼 결과(FR-014) |
| answerText | text | 흘러나온 글(인용 토큰 포함). 진행 중 400ms·200자마다 덮어씀 |
| answer | jsonb? | 완료·멈춤 때 `chat@1`(아래). 진행 중·실패면 null |
| technologyFacts | jsonb | 이번 질문 `check_technologies` 결과 `[{ name, verdict, item?, successors? }]`(R3) |
| provider / model | enum / varchar(80)? | 실제로 답한 제공자·모델 |
| fallbackUsed | bool | |
| limitReached | bool | 도구 15회·60초 한도에 닿음(FR-007) |
| verifiedRate | real? | 확인된 인용 ÷ AI가 낸 인용(인용이 0이면 null) |
| removedCitations | int ≥ 0 | 지운 인용 수 |
| feedback | enum `helpful`·`not_helpful`? | FR-026 |
| promptVersion | varchar(20) | `c1`부터 |
| stopRequestedAt | timestamptz? | 멈춤 요청(R6) |
| startedAt / finishedAt | timestamptz / timestamptz? | |
| createdAt | timestamptz | 한도 계산 기준(KST 날짜) |

제약·인덱스

- `(conversation_id, seq)` 유일
- 부분 유일 `(conversation_id) WHERE status = 'streaming'`: 같은 대화에 진행 중 질문 하나(R7)
- `(owner_id, created_at)`: 하루 한도·동시 진행 조회
- CHECK `char_length(question_text) <= 4000`, `verified_rate between 0 and 1`

상태 전이

```text
streaming ──(답 끝 + 인용 검증 + 저장)──▶ completed
streaming ──(멈춤 요청 확인)──────────▶ stopped   # 그때까지의 글로 chat@1 저장, 확인된 인용만
streaming ──(제공자 실패·형식 오류)──────▶ failed
streaming ──(읽을 때 시작 뒤 90초 지남)──▶ failed(timeout)   # 정리 cron 없음(R7)
```

완료·멈춤·실패 뒤에는 바뀌지 않는다(피드백만 바꿀 수 있음).

## `chat@1` (AiChatTurn.answer)

```ts
interface StoredChatAnswer {
  schema: 'chat@1'
  blocks: ChatBlock[]
  stats: { total: number; verified: number; removed: number }
}
interface ChatBlock {
  key: string                       // 'b1'…
  kind: 'heading' | 'paragraph' | 'list_item' | 'quote' | 'code'
  depth: number                     // 목록 들여쓰기
  ordered: boolean                  // 번호 목록
  text: string                      // 인용 토큰을 뺀 마크다운 인라인 글
  citations: StoredCitation[]       // 007 형식(ref·verdict·removedReason·currentVersionNo·title)
  opinion: boolean                  // ⟦의견⟧ 표시 블록(R2)
  grounded: boolean                 // 확인된 인용 ≥ 1. heading·opinion·30자 이하는 true로 본다
  technologyVerdicts: { name: string; verdict: string; item: string | null }[]  // 이 블록에 언급된 금지·퇴출 기술(R3)
}
```

판정 규칙은 007 R5와 같다: 이번 대화 `seen`(대화의 모든 `ai_tool_call.returned_citations` + 승인 버전 맥락), 질문자 열람 권한, 승인 버전, 항목 키
존재. 형식이 틀린 토큰은 `malformed`로 지운다.

## AiToolCall (`ai_tool_call`, 007 확장)

| 바뀌는 필드 | 규칙 |
| --- | --- |
| requestId | **nullable로 바꿈** |
| turnId | 새 uuid? → ai_chat_turn |
| phase | 007 enum에 `chat` 추가 |

- CHECK `num_nonnulls(request_id, turn_id) = 1`
- `(turn_id, seq)` 부분 유일(turn_id not null). 기존 `(request_id, seq)` 유일은 그대로(NULL은 겹치지 않음)
- 대화의 `seen` = 그 대화 모든 질문의 `returned_citations` 합집합

## AiSettings (`ai_settings`, 007 확장)

| 새 필드 | 타입 | 규칙 |
| --- | --- | --- |
| chatDailyLimit | int | 기본 50, CHECK 1~500(FR-023). 007 `dailyLimit`(권고)과 따로 셈 |

기존 `If-Match` 낙관적 락·감사 전후 값에 함께 들어간다.

## 화면용 값(저장 안 함)

- **ChatContextChip**: `GET /chat/context?ref=` 응답. `{ kind, ref, versionNo, title, status, draft, readable, transferBlocked }`
- **ChatUsage**: `{ todayUsed, dailyLimit, resetsAt }` — 대화 목록 응답에 포함
- **ChatStreamEvent**(SSE, contracts/openapi.yaml): `turn`·`step`·`delta`·`answer`·`error`·`ping`
