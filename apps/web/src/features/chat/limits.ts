/** 질문 길이·맥락 칩 수는 서버 검증과 함께 @tig/rules 한 곳 */
export { CHAT_QUESTION_MAX as QUESTION_MAX, CHAT_CONTEXT_CHIPS_MAX as MAX_CONTEXT_CHIPS } from '@tig/rules'
/**
 * 이 질문 수를 넘으면 긴 대화로 알린다. 서버는 대화를 열 때 long을 주지만 흐름(SSE)에는 싣지 않아,
 * 이어 묻는 동안은 서버와 같은 수(@tig/rules)로 센다
 */
export { CHAT_LONG_CONVERSATION_TURNS as LONG_CONVERSATION_TURNS } from '@tig/rules'
export const CONVERSATION_PAGE = 30
/** 끊긴 뒤 폴링 간격(ADR-0025) */
export const POLL_MS = 1000
export const CONTEXT_STALE_MS = 60_000
