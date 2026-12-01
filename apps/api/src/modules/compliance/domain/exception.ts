/**
 * 컴플라이언스 예외 기한(research C13·C19, FR-023·FR-026). 날짜는 모두 한국 시간 YYYY-MM-DD 문자열이다.
 */

/** 자체 예외 최대 기간(개월) */
export const EXCEPTION_MAX_MONTHS = 12
/** 예외 만료 알림(만료일 N일 전) */
export const EXCEPTION_NOTICE_DAYS = 30
/** 회차 마감 알림(마감일 N일 전) */
export const CAMPAIGN_NOTICE_DAYS = 7
/** 시정 조치 기한 알림(기한 N일 전) */
export const ACTION_NOTICE_DAYS = 3

/** KST 오늘(YYYY-MM-DD) */
export function kstToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** 날짜 + n개월. 월말을 넘으면 그 달 마지막 날로 맞춘다(1월 31일 + 1개월 = 2월 28·29일) */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

/** 자체 예외 만료일 상한(승인일 + 12개월) */
export function maxExpiry(approvedOn: string): string {
  return addMonths(approvedOn, EXCEPTION_MAX_MONTHS)
}

/** 만료일 문제: 지난 날짜이거나 기준일 + 12개월을 넘으면 메시지, 아니면 null */
export function expiryProblem(expiresOn: string, today: string): string | null {
  if (expiresOn < today) return '만료일이 이미 지났습니다'
  if (expiresOn > maxExpiry(today))
    return `만료일은 승인일로부터 ${EXCEPTION_MAX_MONTHS}개월(${maxExpiry(today)}) 이내여야 합니다`
  return null
}

/** 예외가 만료됐는지(만료일 다음 날부터 만료). ADR형은 만료일이 없어 만료되지 않는다 */
export function isExpired(expiresOn: string | null, today: string): boolean {
  return expiresOn !== null && expiresOn < today
}

/**
 * 다음 평가 미리 채우기 키(data-model ComplianceException.groundKey). K-n은 평가표 항목 번호,
 * B-n은 (기술, 기준선 코드, 항목 번호).
 */
export function exceptionGroundKey(
  itemKey: string,
  baseline?: { technologyId: string; citation: string },
): string {
  if (!itemKey.startsWith('B-') || !baseline) return itemKey
  const match = /^(\S+)@v\d+ #(\d+)$/.exec(baseline.citation)
  return match
    ? `${baseline.technologyId}:${match[1]}#${match[2]}`
    : `${baseline.technologyId}:${baseline.citation}`
}
