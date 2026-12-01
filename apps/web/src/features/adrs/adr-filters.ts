export const STATUSES = ['all', 'approved', 'in_review', 'draft', 'proposal', 'rejected'] as const
export const AREAS = ['all', 'AA', 'TA', 'DA'] as const
type Status = (typeof STATUSES)[number]
type Area = (typeof AREAS)[number]
export type ScopeCode = 'FIN' | 'AIR' | 'LOG' | 'MOB'

export interface AdrFilters {
  status: Status
  area: Area
  division: ScopeCode | 'all'
  technology: { id: string; name: string } | null
  system: { id: string; name: string } | null
  q: string
  includeRetired: boolean
  /** 007: all · none · `{부문}/{코드}` */
  project: string
  page: number
}

export function filtersFrom(search: Record<string, string | string[] | undefined>): AdrFilters {
  const one = (key: string) => {
    const value = search[key]
    return Array.isArray(value) ? value[0] : value
  }
  const status = one('status')
  const area = one('area')
  const technologyId = one('technologyId')
  const systemId = one('systemId')
  return {
    status: STATUSES.includes(status as Status) ? (status as Status) : 'all',
    area: AREAS.includes(area as Area) ? (area as Area) : 'all',
    division: (one('division') as ScopeCode | undefined) ?? 'all',
    technology: technologyId ? { id: technologyId, name: one('technologyName') ?? '' } : null,
    system: systemId ? { id: systemId, name: one('systemName') ?? '' } : null,
    q: one('q') ?? '',
    includeRetired: one('includeRetired') === 'true',
    project: one('project') ?? 'all',
    page: Math.max(1, Number(one('page')) || 1),
  }
}

export function urlOf(filters: AdrFilters): string {
  const search = new URLSearchParams()
  if (filters.status !== 'all') search.set('status', filters.status)
  if (filters.area !== 'all') search.set('area', filters.area)
  if (filters.division !== 'all') search.set('division', filters.division)
  if (filters.technology) {
    search.set('technologyId', filters.technology.id)
    search.set('technologyName', filters.technology.name)
  }
  if (filters.system) {
    search.set('systemId', filters.system.id)
    search.set('systemName', filters.system.name)
  }
  if (filters.q) search.set('q', filters.q)
  if (filters.includeRetired) search.set('includeRetired', 'true')
  if (filters.project !== 'all') search.set('project', filters.project)
  if (filters.page > 1) search.set('page', String(filters.page))
  const query = search.toString()
  return query ? `/adrs?${query}` : '/adrs'
}
