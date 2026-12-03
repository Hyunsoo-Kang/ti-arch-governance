/** 에이전트 한도(research R2) */
export const AGENT_LIMITS = {
  maxToolCalls: 30,
  timeoutMs: 120_000,
  scopingToolCalls: 8,
  draftToolCalls: 15,
} as const

/** 질문 하나의 조사 한도(008 FR-007) */
export const CHAT_LIMITS = { maxToolCalls: 15, timeoutMs: 60_000 } as const

/** 답 글 저장 묶음(008 research R1) */
export const CHAT_FLUSH = { ms: 400, chars: 200 } as const

/** 배치 호출 한도(009 research R3, SC-004). 대체 제공자를 포함한 전체 시간 */
export const LAYOUT_LIMITS = {
  timeoutMs: 20_000,
  maxToolCalls: 1,
  requirementChars: 1_000,
  statementChars: 80,
} as const
