/** 기준선 위반으로 보는 수준. 기술 동향 카드와 화면 경고가 같은 규칙을 쓰게 한곳에 둔다 */
export type ViolationLevel = 'prohibited' | 'sunset'

export function isViolationLevel(level: string): level is ViolationLevel {
  return level === 'prohibited' || level === 'sunset'
}

export interface ComponentSignals {
  baseline: { level: string } | null
  intel: { cycle: { state: string } | null; vulnerabilities: { total: number } } | null
}

export interface ComponentFlags {
  /** 시스템 부문 기준선이 이 설치 버전을 금지·퇴출 예정으로 둔다 */
  violation: boolean
  /** 위반이거나, 지원이 끝났거나 곧 끝나거나, 알려진 취약점이 있다 — 화면이 눈에 띄게 표시할 구성 요소 */
  flagged: boolean
}

export function componentFlags({ baseline, intel }: ComponentSignals): ComponentFlags {
  const violation = baseline !== null && isViolationLevel(baseline.level)
  const state = intel?.cycle?.state
  const flagged = violation || state === 'eol' || state === 'soon' || (intel?.vulnerabilities.total ?? 0) > 0
  return { violation, flagged }
}
