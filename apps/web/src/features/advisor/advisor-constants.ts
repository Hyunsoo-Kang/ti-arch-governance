import { AI_REQUIREMENT_MAX as REQUIREMENT_MAX } from '@tig/rules'
export const REQUEST_POLL_MS = 2000
export const CLOCK_TICK_MS = 1000
export const SAVE_SUCCESS_MS = 800

/** 편집기 자동 저장(1.5초)이 끝나야 근거 출처를 남길 수 있어, 그 사이를 몇 번 기다렸다 다시 보낸다 */
export const GROUND_RETRY = { attempts: 6, delayMs: 2000 } as const

export const AI_LIMIT_MAX = { advice: 200, chat: 500 } as const
export const MODEL_NAME_MAX = 80

export { REQUIREMENT_MAX }

/** 현행 시스템 최대 수(047). API MAX_CURRENT_SYSTEMS와 같은 값 */
export const CURRENT_SYSTEMS_MAX = 5
