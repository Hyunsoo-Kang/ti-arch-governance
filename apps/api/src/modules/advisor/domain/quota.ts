/** 하루 요청 한도(data-model AiSettings.daily_limit). 하루는 한국 시간 자정 기준 */

import { kstDayStart } from '../../../shared/time/date.js'

export { kstDayStart }

const DAY_MS = 86_400_000

/** 다음 사용 가능 시각(다음 KST 자정) */
export const quotaResetAt = (now: Date): Date => new Date(kstDayStart(now).getTime() + DAY_MS)

export const quotaExceeded = (usedToday: number, dailyLimit: number): boolean => usedToday >= dailyLimit

/** 채팅 질문이 이 시간 넘게 끝나지 않으면 읽을 때 실패로 본다(research R7, 정리 cron 없음) */
export const CHAT_STALE_MS = 90_000

export const chatTurnStale = (startedAt: Date, now: Date): boolean =>
  now.getTime() - startedAt.getTime() > CHAT_STALE_MS
