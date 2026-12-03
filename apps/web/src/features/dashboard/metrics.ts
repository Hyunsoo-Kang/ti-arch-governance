/** 컴플라이언스 검토 중 = 검토 + 자체 점검 제출 */
export const cmpInReview = (progress: { [stage: string]: number }): number =>
  (progress['in_review'] ?? 0) + (progress['self_submitted'] ?? 0)

/** 준수율(천분율, 1000 = 100%) → 0~1 */
export const rateRatio = (rate: number | null): number | null => (rate === null ? null : rate / 1000)

/** 퇴출 기한이 이 날수 안이면 "곧 퇴출" */
export const SUNSET_SOON_DAYS = 60
