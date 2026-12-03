import { type DivisionCode, isDivisionCode } from '@/shared/lib/divisions'

/** 상단 부문 선택(?division=) — 할 일은 COMMON까지, 산출물 목록은 사업부문만 거른다 */
export type DivisionScope = DivisionCode | null

export function divisionScopeFrom(raw: string | undefined): DivisionScope {
  return isDivisionCode(raw) ? raw : null
}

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
