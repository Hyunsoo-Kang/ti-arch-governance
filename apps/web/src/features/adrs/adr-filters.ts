import { AREAS as AREA_CODES } from '@/shared/lib/areas'
import { routes } from '@/shared/lib/routes'
import { paramReader, type SearchParams } from '@/shared/lib/search-params'
import { isScopeCode, type ScopeCode } from '@/shared/lib/divisions'

export const STATUSES = ['all', 'approved', 'in_review', 'draft', 'proposal', 'rejected'] as const
export const AREAS = ['all', ...AREA_CODES] as const
type Status = (typeof STATUSES)[number]
type Area = (typeof AREAS)[number]
export type { ScopeCode }

export interface AdrFilters {
  status: Status
  area: Area
  division: ScopeCode | 'all'
  /** 고객사 범위 문서만(053) */
  clientId: string | null
  technology: { id: string; name: string } | null
  system: { id: string; name: string } | null
  q: string
  includeRetired: boolean
  /** all · none · `{부문}/{코드}` */
  project: string
  page: number
}

export function filtersFrom(search: SearchParams): AdrFilters {
  const one = paramReader(search)
  const division = one('division')
  const status = one('status')
  const area = one('area')
  const technologyId = one('technologyId')
  const systemId = one('systemId')
  return {
    status: STATUSES.find((s) => s === status) ?? 'all',
    area: AREAS.find((a) => a === area) ?? 'all',
    division: isScopeCode(division) ? division : 'all',
    clientId: one('clientId') ?? null,
    technology: technologyId ? { id: technologyId, name: one('technologyName') ?? '' } : null,
    system: systemId ? { id: systemId, name: one('systemName') ?? '' } : null,
    q: one('q') ?? '',
    includeRetired: one('includeRetired') === 'true',
    project: one('project') ?? 'all',
    page: Math.max(1, Number(one('page')) || 1),
  }
}

export function urlOf(filters: AdrFilters): string {
  return routes.adrs.list({
    status: filters.status === 'all' ? null : filters.status,
    area: filters.area === 'all' ? null : filters.area,
    division: filters.division === 'all' ? null : filters.division,
    clientId: filters.clientId,
    technologyId: filters.technology?.id,
    technologyName: filters.technology?.name,
    systemId: filters.system?.id,
    systemName: filters.system?.name,
    q: filters.q,
    includeRetired: filters.includeRetired ? 'true' : null,
    project: filters.project === 'all' ? null : filters.project,
    page: filters.page > 1 ? filters.page : null,
  })
}
