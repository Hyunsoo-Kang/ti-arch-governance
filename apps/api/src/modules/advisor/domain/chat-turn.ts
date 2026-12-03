export const CHAT_TURN_STATUSES = ['streaming', 'completed', 'stopped', 'failed'] as const
export type ChatTurnStatus = (typeof CHAT_TURN_STATUSES)[number]
export type EndedChatTurnStatus = Exclude<ChatTurnStatus, 'streaming'>

/** 이어 묻기 입력에 넣는 앞 질문(멈춘 답도 답이다) */
export const answeredStatus = (status: ChatTurnStatus): boolean =>
  status === 'completed' || status === 'stopped'

export const CHAT_INPUT_LIMITS = { questionChars: 4_000, contextChips: 3, titleChars: 60 } as const

/** 사용자당 동시에 진행 중인 질문 수(research R7) */
export const STREAMING_PER_USER = 2
