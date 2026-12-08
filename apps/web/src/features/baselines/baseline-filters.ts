import { AREAS as AREA_CODES } from '@/shared/lib/areas'
import { routes, withQuery } from '@/shared/lib/routes'
import { paramReader, type SearchParams } from '@/shared/lib/search-params'
import { isScopeCode, type ScopeCode } from '@/shared/lib/divisions'

export const AREAS = ['all', ...AREA_CODES] as const
export const STATUSES = ['all', 'approved', 'in_review', 'draft', 'rejected'] as const
type Area = (typeof AREAS)[number]
type Status = (typeof STATUSES)[number]
export type { ScopeCode }

export interface BaselineFilters {
  area: Area
  status: Status
  division: ScopeCode | 'all'
  /** 고객사 범위 문서만(053) */
  clientId: string | null
  termId: string | null
  q: string
  includeDeprecated: boolean
  page: number
}

export function filtersFrom(search: SearchParams): BaselineFilters {
  const one = paramReader(search)
  const division = one('division')
  const area = one('area')
  const status = one('status')
  return {
    area: AREAS.find((a) => a === area) ?? 'all',
    status: STATUSES.find((s) => s === status) ?? 'all',
    division: isScopeCode(division) ? division : 'all',
    clientId: one('clientId') ?? null,
    termId: one('termId') ?? null,
    q: one('q') ?? '',
    includeDeprecated: one('includeDeprecated') === 'true',
    page: Math.max(1, Number(one('page')) || 1),
  }
}

export function urlOf(filters: BaselineFilters): string {
  return withQuery(routes.baselines.list(), {
    area: filters.area === 'all' ? null : filters.area,
    status: filters.status === 'all' ? null : filters.status,
    division: filters.division === 'all' ? null : filters.division,
    clientId: filters.clientId,
    termId: filters.termId,
    q: filters.q,
    includeDeprecated: filters.includeDeprecated ? 'true' : null,
    page: filters.page > 1 ? filters.page : null,
  })
}
