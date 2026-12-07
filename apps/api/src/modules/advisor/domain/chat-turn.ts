import { CHAT_CONTEXT_CHIPS_MAX, CHAT_QUESTION_MAX } from '@tig/rules'

export const CHAT_TURN_STATUSES = ['streaming', 'completed', 'stopped', 'failed'] as const
export type ChatTurnStatus = (typeof CHAT_TURN_STATUSES)[number]
export type EndedChatTurnStatus = Exclude<ChatTurnStatus, 'streaming'>

/** 이어 묻기 입력에 넣는 앞 질문(멈춘 답도 답이다) */
export const answeredStatus = (status: ChatTurnStatus): boolean =>
  status === 'completed' || status === 'stopped'

/** 질문 길이·맥락 칩 수는 웹 입력과 함께 @tig/rules 한 곳 */
export const CHAT_INPUT_LIMITS = {
  questionChars: CHAT_QUESTION_MAX,
  contextChips: CHAT_CONTEXT_CHIPS_MAX,
  titleChars: 60,
} as const

/** 사용자당 동시에 진행 중인 질문 수(research R7) */
export const STREAMING_PER_USER = 2
