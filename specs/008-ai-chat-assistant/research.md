# Research: 모든 화면의 AI 채팅 (008)

007의 결정(R1 제공자 추상화, R5 인용 검증, R6 요청자 권한 도구, R8 가림, R12 감사, R14 각본 모델)은 그대로 따른다. 여기서는 채팅이라서 새로
정해야 하는 것만 다룬다.

## R1. 답을 흘려 보내는 경로

- **Decision**: 질문 접수 요청(`POST /api/v1/chat/turns`)의 응답을 그대로 SSE(`text/event-stream`)로 흘린다. 생성 작업은 응답 흐름과
  떼어 `BackgroundRunner`(Vercel `waitUntil`, 007 R3)로 등록해, 브라우저가 끊겨도 같은 함수 실행 안에서 끝까지 만들고 저장한다.
  - 진행은 DB에도 남긴다: 도구 호출은 부를 때마다 `ai_tool_call`에, 답 글은 400ms 또는 200자마다 `ai_chat_turn.answer_text`에 덮어쓴다.
  - 다시 열거나 흐름이 끊기면 `GET /api/v1/chat/turns/{id}`를 1초 간격으로 폴링해 이어 보인다(진행 중이면 지금까지의 글·단계).
  - 응답 머리: `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`. 15초마다 `: ping` 주석 줄을 보내 중간 장비가 끊지 않게 한다.
- **Rationale**: 함수 하나로 끝나 상태 없는 요청 원칙(헌장 서버리스 제약)을 지킨다. 다른 인스턴스로 이벤트를 넘길 pub/sub가 필요 없다.
  스트림이 프록시(웹 `proxy.ts` rewrite → api)에서 버퍼링돼도 폴링으로 결과가 보이므로 기능이 깨지지 않는다(움직임만 덜함).
- **Alternatives considered**:
  - 007처럼 202 + 폴링만: 단순하지만 "흘러나오는" 답(사용자 요구)이 안 된다. 폴러가 400ms 간격으로 글을 받아 흉내 낼 수는 있으나 첫 글자까지
    최대 1초 늦고 요청 수가 많다. → 끊긴 뒤의 대체 경로로만 쓴다.
  - 접수와 흐름 구독을 나눔(`POST` 202 + `GET …/events` SSE): 구독 함수가 다른 인스턴스에서 돌면 생성 인스턴스의 이벤트를 받으려면 DB 폴링이나
    pub/sub가 필요하다. 같은 실행 안에서 흘리는 편이 단순하다.
  - WebSocket·Vercel Workflow·Queues: 새 인프라. 60초 이하 작업에 과하다.
- **확인할 것(구현 첫 작업)**: 로컬 `next dev` rewrite와 Vercel 외부 rewrite가 SSE를 버퍼링 없이 통과하는지 스파이크로 확인한다. 버퍼링되면
  웹에 `app/api/v1/chat/turns/route.ts` 스트리밍 전달 라우트를 두는 안(ADR-0025 대안)으로 바꾼다.

## R2. 답의 모양과 인용 표기

- **Decision**: 답은 제출 도구가 아니라 **흘러나오는 마크다운 글**이다. 인용은 글 안에 `⟦BSL-TA-0003@v2 #7⟧` 토큰으로 넣게 한다.
  - 끝나면 시스템이 글을 블록(문단·목록 항목·제목)으로 나누고, 블록마다 토큰을 뽑아 007 `CitationVerifier.judge`로 판정한 뒤 `chat@1` 구조로
    저장한다(data-model). 지운 인용의 토큰은 글에서 뺀다.
  - 제목이 아니고 30자를 넘는 블록에 확인된 인용이 하나도 없으면 `grounded=false`("근거 없음"). 맺음말·되묻기처럼 사실 주장이 아닌 블록은 AI가
    `⟦의견⟧`으로 표시하게 하고, 이 블록은 "AI 의견" 표시로 구분한다(근거 없음과 다르게).
  - 흐르는 동안 화면은 토큰을 "확인 중" 칩으로 그린다(FR-008). 끝나면 저장된 `chat@1`으로 바꿔 그린다.
- **Rationale**: 제출 도구(구조화 출력)는 끝날 때 한 번에 나와 흘려 보낼 수 없다. 블록 단위 판정은 007의 주장 단위 판정과 같은 의미를 준다.
  토큰 형식이 산출물 인용(`CODE@vN #n`)과 같아 기존 파서(`parseItemCitation`)를 그대로 쓴다.
- **Alternatives considered**: 글로 흘린 뒤 별도 호출로 구조화 재작성 → 비용·시간 두 배, 흘린 글과 저장 글이 달라진다. 문장 단위 판정 → 한국어
  문장 분리가 불안정하고 칩이 너무 잘게 흩어진다.

## R3. 기술 판정(FR-006)

- **Decision**: 답 안의 기술 판단은 AI 글로 두되, 이번 질문에서 `check_technologies` 도구가 돌려준 판정을 **시스템 사실**로 답 아래에 따로
  보인다("기준선 판정" 줄: 기술 · 판정 · 근거 항목). AI 글과 판정이 다르면(글에서 권장했는데 금지 등) 그 기술 칩에 "기준선과 다름"을 표시한다.
  - 다름 판정은 007 `TechnologyService.matchNames`로 블록 안 기술 이름을 찾고, 같은 블록의 어조를 보지 않고 **금지·퇴출 기술이 언급된 블록**에
    판정 칩을 붙이는 방식으로 단순화한다.
- **Rationale**: 권고처럼 `stance` 필드가 없는 자유 글에서 "권장했는지"를 시스템이 정확히 알 수 없다. 판정 자체는 결정적 규칙에서 오므로 그대로
  보여 주는 것이 안전하다.

## R4. 화면 맥락

- **Decision**: 웹이 현재 경로에서 대상을 뽑는다(`features/chat/context-from-path.ts`).

  | 경로 | 맥락 |
  | --- | --- |
  | `/adrs/[code]`(`?v=`), `/principles/[code]`(`/v/[n]`), `/baselines/[code]`(`/v/[n]`), `/reviews/[code]`(`/v/[n]`), `/compliance/[code]`(`/v/[n]`) | 산출물 `CODE` + 보고 있는 버전(없으면 화면이 보여 주는 현재 버전) |
  | `/projects/[id]` | 프로젝트 |
  | `/systems/[id]/…` | 시스템(기존 `get_system` 도구 모양) |
  | 그 밖 | 없음 |

  - 칩 표시용으로 `GET /api/v1/chat/context?ref=` 가 제목·버전·상태·초안 여부·전송 차단 여부를 돌려준다(권한 밖이면 404와 같게 "볼 수 없음").
  - 질문 때 서버가 맥락을 다시 풀어(요청자 권한·전송 정책) `<context>` 데이터 블록으로 넣는다. 본문은 `get_artifact`와 같은 요약 모양
    (`ArtifactDigests`·`DraftCheck.material` 재사용, 영업은 결과 수준).
  - 승인 버전 맥락은 이번 대화의 `seen`에 넣어 인용할 수 있다. 초안은 `seen`에 넣지 않는다(FR-013).
  - 맥락은 질문당 3개까지. 수동 추가는 기존 전역 검색 API로 고른다.
- **Rationale**: 경로 규칙은 이미 안정적이고 화면마다 코드를 고치지 않아도 된다. 서버가 다시 풀어야 칩 위조로 권한·전송 정책을 우회할 수 없다.
- **Alternatives considered**: 화면마다 `useChatContext()`로 등록 → 화면 수만큼 수정, 빠뜨리기 쉽다. 경로 규칙으로 시작하고 예외만 등록한다.

## R5. 이어 묻기와 맥락 길이

- **Decision**: 이어 질문에는 같은 대화의 **최근 문답 6개**(질문은 가린 글, 답은 토큰 포함 저장 글)와 그 이전의 **결정적 요약**(이전 질문 목록
  각 120자, 인용된 `CODE@vN` 목록)을 넣는다. 요약을 만드는 모델 호출은 하지 않는다. `seen`은 대화 전체의 도구 결과다. 질문 30개를 넘으면 입력란
  위에 새 대화를 권한다(막지는 않음).
- **Rationale**: 요약 모델 호출은 비용·지연이 들고 요약 품질 검증이 어렵다. 결정적 요약은 테스트할 수 있다.

## R6. 모델 포트 확장

- **Decision**: `AdvisorModel`에 `stream(input: ChatRunInput, sink: ChatSink): Promise<ChatRunResult>`를 더한다.
  - AI SDK 어댑터: `streamText`(tools, `stopWhen: isStepCount(maxToolCalls + 1)`, 한도에 닿으면 `prepareStep`으로 `activeTools: []`·
    `toolChoice: 'none'`을 줘 글로 마무리). `fullStream`의 `tool-call`·`tool-result`·`text-delta`를 `sink`로 넘긴다.
  - 대체 제공자: **글이 한 글자도 나오기 전에** 실패하면 대체 제공자로 처음부터 한 번 다시 한다. 글이 나온 뒤 실패하면 그 질문은 실패로 끝낸다
    (사용자에게 반쪽 글 두 개를 보이지 않기 위해).
  - 멈춤: `AbortSignal`을 받는다. 서버는 질문 행의 `stop_requested_at`을 도구 호출·글 저장 때마다 확인하고, 같은 인스턴스면 즉시 abort한다.
  - 각본 모델(007 R14): 각본에 `deltas`(글 조각)와 도구 호출 순서를 적어 결정적으로 흘린다. `#scenario:` 표식은 질문에서도 쓴다.
- **Alternatives considered**: 채팅 전용 포트를 따로 둠 → 제공자 키·대체·각본 설정이 두 벌. 같은 포트에 메서드를 더하는 편이 단순하다.

## R7. 한도·동시 진행

- **Decision**: 하루 채팅 질문 수는 `ai_chat_turn`의 질문자·KST 날짜로 센다(007 `quota.ts`의 KST 경계 재사용). 실패·멈춤도 센다(접수 기준).
  같은 대화에 진행 중 질문은 1개(부분 유일 인덱스), 사용자당 진행 중 2개(접수 시 조회). 진행 중인데 90초가 지난 질문은 읽을 때 `failed(timeout)`
  으로 본다(007의 "읽을 때 시간 초과"와 같은 방식, 정리 cron 없음).

## R8. 움직임 구현(Goo menu·Streaming reply·Agent steps)

- **Decision**: 세 가지 모두 의존성 없이 기존 `shared/ui/motion/spring.ts`(semi-implicit Euler, 4 substeps, 1/30 상한 — designbookmark
  `motion.js`와 같은 적분)로 다시 구현한다.
  - **Goo menu**(`shared/ui/motion/goo-menu.tsx`): + 버튼과 거품 3개를 SVG goo 필터(`feGaussianBlur stdDeviation=10` →
    `feColorMatrix` 알파 `18 -7`) 묶음 안에 둔다. 펼침 `goo-out 230/15`, 접힘 `goo-in 520/34`, 거품 시차 45ms, 거품 거리 112px(부채꼴, 화면
    모서리 쪽으로), 끌기 후 제자리 `goo-release 300/12`, 안내 토스트로 늘어나기 `goo-toast 260/17`·2600ms(예: "AI 기능이 꺼져 있습니다",
    "오늘 채팅 질문을 다 썼습니다"). 글자·아이콘은 필터 밖 같은 위치에 겹쳐 흐려지지 않게 한다. 움직임 줄이기면 펼침·접힘을 바로 놓는다.
  - **Streaming reply**(`features/chat/streaming-reply.tsx`): 새로 붙은 단어마다 `word-blur`(이미 있는 `m-word`) 0.7s를 45ms 시차로 걸고,
    끝에 깜빡이는 막대 캐럿(`m-caret-idle`)을 둔다. 마크다운은 블록이 닫힐 때 렌더하고, 열린 블록은 일반 글로 흘린다. 답 완료 시점에만
    `aria-live`로 알린다.
  - **Agent steps**(`features/chat/agent-steps.tsx`): Kokonut UI `ai-loading`(MIT)의 동작·시간값을 그대로 옮긴다(아이콘 교체 0.18s·blur 2px,
    스피너 0.8s, 체크 그리기 0.3s/지연 0.05s, 레일 채움 500ms, 로그 줄 높이 24px·3줄·높이 240ms·이동 300ms, 물결 1.6s·글자 지연 0.05s, 펼침
    0.25s, 경과 시간 500ms 간격, 완료 시 접힘). `motion` 라이브러리 대신 CSS transition·`@keyframes`와 우리 스프링을 쓴다. 출처·라이선스를 파일
    머리에 남긴다. 색은 우리 토큰(`--primary`, `--st-accepted`, `--muted`, `--danger`).
- **Rationale**: 웹에 `motion` 의존성을 새로 들이지 않는다(헌장 V). 이미 스프링 엔진과 단위 테스트가 있다.

## R9. 채팅 창 자리와 화면 이동

- **Decision**: `(shell)/layout.tsx`에 `ChatDock`(클라이언트)을 한 번 둔다. 상태(열림·대화 ID·입력 중 글·진행 중 질문)는 React 컨텍스트에 두어
  App Router 화면 이동에도 유지된다. 넓은 화면(≥ 1024px)은 오른쪽 420px 패널(본문을 밀지 않고 겹침, 접기 가능), 좁은 화면은 전체 화면 시트.
  AI 버튼 위치는 `localStorage`(사용자 편의, 없으면 오른쪽 아래)에 둔다.
- 기능 끔(`aiEnabled()` 007)일 때는 `ChatDock`을 그리지 않는다.
- feature 간 import 금지: 인용 링크 함수 `citationHref`는 `features/advisor`에서 `shared/lib/citation-href.ts`로 옮겨 둘이 함께 쓴다.

## R10. 감사·지표

- 감사 동작: `chat.answered`·`chat.stopped`·`chat.failed`(대상 `ai_chat_turn`), `chat.archived`(대상 `ai_conversation`).
  `after`에 대화 ID·제공자/모델·대체 여부·맥락 대상·도구 호출 수·가린 항목 수·인용 통계·소요 ms. 질문·답 글은 넣지 않는다.
- 도구 호출 상세(조건·돌려준 인용)는 007처럼 `ai_tool_call`에 남고, 감사 화면의 "조사 기록"에서 질문 단위로 본다.
- 지표: 007 `metrics.ts`에 채팅 묶음(질문 수, 근거 확인률 평균, 실패율, 평균 소요, 도움됨 비율)을 더한다.

## R11. 기록 문서

- ADR-0025 "AI 채팅 응답 흘려 보내기(같은 실행 SSE + `waitUntil` + DB 진행 + 폴링 대체)"를 쓴다. R1 스파이크 결과(프록시 통과 여부)를 결과에 남긴다.
