import { AREAS, type Area } from '@/shared/lib/areas'
import { firstParam, type SearchParams } from '@/shared/lib/search-params'
import type { ScopeCode } from '@/shared/review/scope-picker'

export const RADAR_VIEWS = ['table', 'radar'] as const
export type RadarView = (typeof RADAR_VIEWS)[number]

export const radarViewFrom = (query: SearchParams): RadarView =>
  firstParam(query['view']) === 'radar' ? 'radar' : 'table'

export interface RadarFilters {
  area: 'all' | Area
  division: ScopeCode | 'all'
}

export function radarFiltersFrom(query: SearchParams, divisions: readonly ScopeCode[]): RadarFilters {
  const area = firstParam(query['area'])
  const division = firstParam(query['division'])
  return {
    area: AREAS.find((a) => a === area) ?? 'all',
    division: divisions.find((d) => d === division) ?? 'all',
  }
}

export function radarQueryString(filters: RadarFilters, view: RadarView = 'table'): string {
  const search = new URLSearchParams()
  if (view === 'radar') search.set('view', 'radar')
  if (filters.area !== 'all') search.set('area', filters.area)
  if (filters.division !== 'all') search.set('division', filters.division)
  return search.toString()
}
