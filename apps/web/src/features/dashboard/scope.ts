import type { DivisionScope } from './load'

/** 위젯이 함께 쓰는 범위: 상단 부문 선택과 요청 시각(서버가 한 번 정한다) */
export interface DashboardScope {
  division: DivisionScope
  now: number
}

/** 목록 링크에 부문을 함께 실어 같은 범위의 목록으로 간다 */
export function withDivision(href: string, division: DivisionScope, key = 'division'): string {
  if (!division || division === 'COMMON') return href
  return `${href}${href.includes('?') ? '&' : '?'}${key}=${division}`
}

/** 천분율(875) → "87.5%" */
export function formatRate(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? '—' : `${(rate / 10).toFixed(1)}%`
}
