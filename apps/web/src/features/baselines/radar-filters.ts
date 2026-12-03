import { AREAS, type Area } from '@/shared/lib/areas'
import { firstParam, type SearchParams } from '@/shared/lib/search-params'
import type { ScopeCode } from '@/shared/review/scope-picker'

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

export function radarQueryString(filters: RadarFilters): string {
  const search = new URLSearchParams()
  if (filters.area !== 'all') search.set('area', filters.area)
  if (filters.division !== 'all') search.set('division', filters.division)
  return search.toString()
}
