import type { Schemas } from '@tig/api-client'
import { paramReader, type SearchParams } from '@/shared/lib/search-params'
import { AREAS as AREA_CODES } from '@/shared/lib/areas'

export const AREAS = ['all', ...AREA_CODES] as const
export const STATUSES = ['all', 'approved', 'in_review', 'draft', 'rejected'] as const
type Area = (typeof AREAS)[number]
type Status = (typeof STATUSES)[number]
export type ScopeCode = NonNullable<Schemas['PrincipleScopeDto']['codes']>[number]

export interface PrincipleFilters {
  area: Area
  status: Status
  division: ScopeCode | 'all'
  termId: string | null
  q: string
  includeDeprecated: boolean
  page: number
}

export function filtersFrom(search: SearchParams): PrincipleFilters {
  const one = paramReader(search)
  const area = one('area')
  const status = one('status')
  return {
    area: AREAS.includes(area as Area) ? (area as Area) : 'all',
    status: STATUSES.includes(status as Status) ? (status as Status) : 'all',
    division: (one('division') as ScopeCode | undefined) ?? 'all',
    termId: one('termId') ?? null,
    q: one('q') ?? '',
    includeDeprecated: one('includeDeprecated') === 'true',
    page: Math.max(1, Number(one('page')) || 1),
  }
}
