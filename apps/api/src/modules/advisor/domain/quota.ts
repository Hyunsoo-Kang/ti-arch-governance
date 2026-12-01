/** 하루 요청 한도(data-model AiSettings.daily_limit). 하루는 한국 시간 자정 기준 */

const KST_OFFSET_MS = 9 * 3_600_000
const DAY_MS = 86_400_000

/** now가 속한 KST 날짜의 시작(UTC 시각) */
export function kstDayStart(now: Date): Date {
  const kst = now.getTime() + KST_OFFSET_MS
  return new Date(Math.floor(kst / DAY_MS) * DAY_MS - KST_OFFSET_MS)
}

/** 다음 사용 가능 시각(다음 KST 자정) */
export const quotaResetAt = (now: Date): Date => new Date(kstDayStart(now).getTime() + DAY_MS)

export const quotaExceeded = (usedToday: number, dailyLimit: number): boolean => usedToday >= dailyLimit
