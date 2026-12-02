# Implementation Plan: 모든 화면의 AI 채팅 (AI Chat Assistant)

**Branch**: `008-ai-chat-assistant` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/008-ai-chat-assistant/spec.md`

## Summary

007 AI 권고 위에 **어느 화면에서든 여는 채팅**을 더한다.

- 오른쪽 아래 Goo menu로 채팅·새 권고·권고 이력에 들어간다.
- 채팅은 007의 읽기 전용 조회 도구로 근거를 찾아 답을 **흘려 보내고**, 조사 단계를 Agent steps로 보여 준다. 끝나면 답을 블록으로 나눠 007과 같은
  인용 검증을 거쳐 저장한다(R2).
- 지금 보고 있는 ADR·리뷰·기준선·원칙·평가·프로젝트·시스템을 경로에서 뽑아 맥락 칩으로 붙이고, 서버가 권한·전송 정책으로 다시 푼다(R4).
- 대화는 저장해 이어 보고 감사에 남긴다. 채팅 한도는 권고와 따로 둔다(기본 하루 50).

기술적으로 하는 일은 다음과 같다.

- `advisor` 모듈 안에 채팅을 둔다(같은 BC: 같은 도구·검증·설정·전송 정책·감사). 새 모듈로 나누면 공개 API로 내보낼 것이 너무 많다.
- 모델 포트에 `stream()`을 더하고(R6), 질문 접수 응답을 SSE로 흘리면서 생성은 `BackgroundRunner`로 떼어 끝까지 저장한다(R1).
- 웹은 `features/chat`(창·대화·흘림·단계·맥락)과 `shared/ui/motion/goo-menu`를 새로 두고 `(shell)/layout`에 한 번 붙인다.
- 새 ADR-0025(채팅 흘려 보내기).

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`), Node.js 22 LTS (001~007과 같음)

**Primary Dependencies**: 007과 같다. 새 의존성 없음.

- `ai` `streamText`(R6)
- 웹 움직임은 기존 스프링 엔진(R8). `motion` 라이브러리를 들이지 않는다.

**Storage**: PostgreSQL. 마이그레이션 `0027_chat`: `ai_conversation`, `ai_chat_turn`, `ai_tool_call.turn_id`(+`request_id` nullable,
`phase=chat`), `ai_settings.chat_daily_limit`([data-model.md](data-model.md)).

**Testing**:

- Vitest 단위: 마크다운 블록 분할·토큰 추출, `chat@1` 판정(grounded·opinion·짧은 블록), 결정적 대화 요약, 경로→맥락 규칙(웹), SSE 이벤트
  직렬화, 채팅 한도(KST), 단계 라벨
- Testcontainers 통합(각본 모델): [quickstart.md](quickstart.md) 16개 시나리오 + 007 회귀(ai_tool_call 변경)
- Playwright + axe E2E(각본 모델): quickstart E2E 4개
- 실제 Claude: `advisor:smoke`에 채팅 질문 2개 추가(첫 글자·완료 시간 기록)

**Target Platform**: Vercel Pro(`hnd1`), api 함수 `maxDuration` 300초(007과 같음, 채팅은 60초 한도).

**Project Type**: 웹 애플리케이션(001 모노레포에 모듈 기능·화면 추가)

**Performance Goals**: 첫 단계 ≤ 2초, 첫 글자 ≤ 15초(90%), 완료 p95 ≤ 60초(SC-001·002). 진행 조회 p95 300ms. 글 저장은 400ms/200자 묶음.

**Constraints**:

- 읽기 전용: 채팅은 어떤 산출물도 만들거나 바꾸지 않는다(FR-004). 도구는 007 조사 도구만.
- 권한·가림·전송 정책은 007 구현(`AdvisorTools`·`TransferPolicy`·`redaction`·`ArtifactDigests`)을 그대로 부른다.
- 질문·답 글은 감사 로그에 넣지 않는다(FR-021).
- feature 간 import 금지: `citationHref`를 `shared/lib`로 옮긴다(R9).
- 상태 없는 요청: 같은 실행 안 SSE + `waitUntil`, 진행은 DB(R1). 인스턴스 간 이벤트 전달 없음.

**Scale/Scope**: 하루 질문 수천 건(사용자당 50), 질문당 도구 ≤ 15, 대화당 질문 수십 개. 화면은 셸 전체에 걸친 버튼·창 하나 + AI 설정 한도
필드 + 현황 채팅 묶음.

## Constitution Check

*GATE: Phase 0 전 통과. Phase 1 설계 후 재확인 완료.*

| 원칙·제약 | 판정 | 근거 |
| --- | --- | --- |
| I 추적성·불변 | 통과 | 답은 조회 시점 버전 인용으로 고정 저장, 다시 열 때 재생성 없음(FR-016). 대화는 삭제하지 않고 보관만(FR-017). 설정 변경 감사 |
| II 보안·접근 통제 | 통과 | 도구·맥락 모두 질문자 권한으로 서버에서 다시 풂(R4, 칩 위조 무력). 영업 결과 수준. 전송 정책. 대화는 본인·`audit.read`만. 질문 원문은 본인에게만 |
| III 계약 우선 API | 통과 | [contracts/openapi.yaml](contracts/openapi.yaml)(SSE 이벤트 스키마 포함), [contracts/chat-agent.md](contracts/chat-agent.md). 문제 유형 `ai-busy` 추가. 웹은 생성 타입 사용(SSE 이벤트도 생성 스키마 타입) |
| IV 테스트 규율 | 통과 | 블록 분할·판정·요약·한도 단위. 각본 모델로 흐름 전체를 실제 PostgreSQL에서 통합(인가 실패·영업·전송 차단·초안 포함). E2E + axe |
| V 단순성 | 통과 | 새 의존성·새 인프라 없음(pub/sub·큐 없음). 요약 모델 호출 없음(결정적 요약). 새 모듈 대신 advisor 안. 정리 cron 없음(읽을 때 시간 초과) |
| VI 한국어·접근성 | 통과 | `ko.json` `chat` 네임스페이스. 메뉴 키보드 조작·Esc, 단계 `<output>`, 답 완료 시 한 번 알림, 움직임 줄이기. axe 라이트·다크 |
| VII AI 원칙 | 통과 | 제공자 추상화(포트 `stream`). 모든 사실 주장에 확인된 인용 또는 "근거 없음"/"AI 의견" 구분. 기록 반영 없음. 전송 RBAC·정책, 호출 감사 |
| 서버리스 제약 | 통과 | 상주 워커 없음. 생성은 접수 요청의 `waitUntil` 안. 진행은 DB, 끊기면 폴링(R1) |
| 낙관적 락 | 통과 | AI 설정 `If-Match`(chatDailyLimit 포함). 대화·질문은 동시 수정 대상이 아님(진행 중 하나 제약은 부분 유일 인덱스) |
| 설계 방법론 | 통과 | advisor BC 4계층에 채팅 서비스·쿼리·컨트롤러 추가. 모델은 포트, 웹은 feature `chat` → shared 단방향 |
| 기술 결정 기록 | 통과 | ADR-0025 작성(R11) |

## Project Structure

### Documentation (this feature)

```text
specs/008-ai-chat-assistant/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── openapi.yaml
│   ├── chat-agent.md
│   └── ui-motion.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
docs/adr/0025-ai-chat-streaming.md

apps/api/
├── prisma/schema/advisor.prisma        # AiConversation·AiChatTurn, AiToolCall.turnId, AiSettings.chatDailyLimit
├── prisma/migrations/0027_chat
└── src/modules/advisor/
    ├── domain/
    │   ├── chat-blocks.ts              # 마크다운 블록 분할·인용 토큰 추출·chat@1 판정 규칙(+spec)
    │   ├── chat-history.ts             # 최근 6개 + 결정적 요약(+spec)
    │   └── quota.ts                    # 채팅 한도 함수 추가
    ├── application/
    │   ├── ports.ts                    # AdvisorModel.stream, ChatRunInput·ChatSink·ChatRunResult
    │   ├── prompts.ts                  # CHAT_INSTRUCTIONS(c1)
    │   ├── chat-context.ts             # 맥락 풀기(권한·전송·초안·영업)
    │   ├── chat.service.ts             # 접수(한도·동시·가림·대화 생성)·멈춤·평가·보관
    │   ├── chat-runner.ts              # 흐름: 도구 기록·글 묶음 저장·검증·저장·감사·대체
    │   ├── chat.queries.ts             # 목록·대화·질문 상태(읽을 때 시간 초과)
    │   ├── metrics.ts, settings.service.ts   # 채팅 묶음·chatDailyLimit
    ├── infrastructure/
    │   ├── ai-sdk-model.ts             # stream(): streamText·대체·abort
    │   ├── scripted-model.ts, scripted-scenarios.ts   # 흘림 각본
    │   └── advisor.store.ts            # 대화·질문·tool_call(turn) 저장소
    └── presentation/
        ├── chat.controller.ts          # /chat/* (SSE 응답)
        └── dto/chat.dto.ts
apps/api/test/integration/chat.int.spec.ts
apps/api/scripts/advisor-smoke.ts       # 채팅 질문 추가

apps/web/src/
├── app/(shell)/layout.tsx              # ChatDock 붙이기(aiEnabled일 때)
├── shared/lib/citation-href.ts         # features/advisor에서 옮김
├── shared/ui/motion/goo-menu.tsx       # Goo menu
├── features/chat/
│   ├── chat-dock.tsx                   # 버튼·창 자리, 상태 컨텍스트(화면 이동 유지)
│   ├── chat-panel.tsx                  # 머리(대화 목록·새 대화·접기)·문답 목록·입력란·남은 수
│   ├── use-chat-stream.ts              # SSE 읽기(fetch ReadableStream), 끊기면 폴링
│   ├── streaming-reply.tsx             # 흘러나오는 답, 확인 중 칩 → 판정 칩
│   ├── chat-answer.tsx                 # chat@1 블록·인용 칩·근거 없음·AI 의견·기준선 판정 줄·평가
│   ├── agent-steps.tsx                 # Kokonut AI loading 포팅
│   ├── context-chips.tsx, context-from-path.ts(+spec)  # 맥락 칩·경로 규칙·산출물 고르기
│   └── conversation-list.tsx
├── features/advisor/settings-form.tsx, metrics-view.tsx   # 채팅 한도·지표
└── messages/ko.json                    # chat 네임스페이스
apps/web/e2e/chat.spec.ts
```

**Structure Decision**: 채팅은 007과 같은 BC라 `advisor` 모듈 안에 둔다. 웹은 셸 레이아웃에 한 번 붙는 `features/chat`.

- 넓은 화면: 오른쪽 420px 창(본문 위에 겹침, 접기). 좁은 화면: 전체 화면 시트.
- 그래픽은 사용자 취향(움직임 있는 그래픽, 카드 격자 지양)을 따른다. Goo menu·흘러나오는 답·조사 단계 외에 새 그래픽은 넣지 않는다.

## 구현 순서

1. Foundational
   - **SSE 스파이크**: 로컬 rewrite·Vercel Preview에서 버퍼링 여부 확인 → ADR-0025
   - 마이그레이션 0027, 저장소, 포트 `stream`, 각본 흘림, 설정 `chatDailyLimit`
   - `citationHref` 이동
2. US1 + US2 질의응답·인용 검증(P1): 접수·한도·동시, 러너(도구 기록·글 묶음 저장), 블록 분할·검증·저장, SSE 컨트롤러, Goo menu, 창·흘림·단계·
   답 렌더, 화면 이동 유지
3. US3 화면 맥락(P1): 경로 규칙, 맥락 풀기 API·칩, 서버 맥락 블록(초안·영업·전송 차단), 산출물 고르기
4. 실제 제공자: `streamText` 어댑터·대체·abort, 스모크
5. US4 대화 저장·이어 보기(P2): 목록·다시 열기·이어 묻기(최근 6 + 요약)·보관·폴링 복구
6. US5 운영 통제(P3): 설정 화면 채팅 한도, 기능 끔 숨김, 현황 채팅 묶음, 평가
7. Polish: 접근성(키보드·낭독·움직임 줄이기), 문구, quickstart 성능 기록, 운영 반영 준비(마이그레이션 0027)

## Complexity Tracking

| 추가 복잡도 | 필요한 이유 | 더 단순한 대안을 버린 이유 |
| --- | --- | --- |
| SSE 흘림 + DB 진행 + 폴링 대체 | 사용자가 Streaming reply(흘러나오는 답)를 요구. 끊겨도 답 보존(Edge Case) | 폴링만: 첫 글자가 늦고 흘림 표현이 거칠다. 별도 구독 경로: 인스턴스 간 전달에 pub/sub 필요 |
| 글 → 블록 분할 후 인용 검증 | 흘리는 글은 구조화 출력이 아님. 그래도 SC-003(위반 0건) 필요 | 구조화 재작성 호출: 비용·지연 두 배, 흘린 글과 저장 글 불일치 |
| `ai_tool_call` 다형(request_id 또는 turn_id) | 도구 기록·seen·감사 조사 기록을 007과 한 곳에서 | 채팅 전용 도구 기록 표: 같은 모양 두 벌, 조사 기록 화면 두 벌 |
| Goo menu·Agent steps 직접 구현 | 사용자가 지정한 움직임. 웹에 `motion` 의존성 추가를 피함 | `motion` 도입: 번들·의존성 증가, 이미 스프링 엔진 있음 |
