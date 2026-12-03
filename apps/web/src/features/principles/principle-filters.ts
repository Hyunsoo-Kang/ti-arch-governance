import type { Schemas } from '@tig/api-client'
import { paramReader, type SearchParams } from '@/shared/lib/search-params'
import { AREAS as AREA_CODES } from '@/shared/lib/areas'
import { principleRoutes } from './principle-routes'

export const AREAS = ['all', ...AREA_CODES] as const
export const STATUSES = ['all', 'approved', 'in_review', 'draft', 'rejected'] as const
export type AreaFilter = (typeof AREAS)[number]
export type StatusFilter = (typeof STATUSES)[number]
export type ScopeCode = NonNullable<Schemas['PrincipleScopeDto']['codes']>[number]
export const SCOPE_CODES = ['FIN', 'AIR', 'LOG', 'MOB'] as const satisfies readonly ScopeCode[]

export interface PrincipleFilters {
  area: AreaFilter
  status: StatusFilter
  division: ScopeCode | 'all'
  termId: string | null
  q: string
  includeDeprecated: boolean
  page: number
}

const oneOf =
  <T extends string>(values: readonly T[]) =>
  (value: string | undefined): value is T =>
    values.some((v) => v === value)

export const isScopeCode = oneOf(SCOPE_CODES)
const isArea = oneOf(AREAS)
const isStatus = oneOf(STATUSES)

export function filtersFrom(search: SearchParams): PrincipleFilters {
  const one = paramReader(search)
  const area = one('area')
  const status = one('status')
  const division = one('division')
  return {
    area: isArea(area) ? area : 'all',
    status: isStatus(status) ? status : 'all',
    division: isScopeCode(division) ? division : 'all',
    termId: one('termId') ?? null,
    q: one('q') ?? '',
    includeDeprecated: one('includeDeprecated') === 'true',
    page: Math.max(1, Number(one('page')) || 1),
  }
}

export function clearedFilters(filters: PrincipleFilters): PrincipleFilters {
  return {
    ...filters,
    area: 'all',
    status: 'all',
    division: 'all',
    termId: null,
    q: '',
    includeDeprecated: false,
    page: 1,
  }
}

export function isFiltered(filters: PrincipleFilters): boolean {
  return (
    filters.area !== 'all' ||
    filters.status !== 'all' ||
    filters.division !== 'all' ||
    filters.termId !== null ||
    filters.q !== '' ||
    filters.includeDeprecated
  )
}

export function principleListUrl(filters: PrincipleFilters): string {
  return principleRoutes.listOf({
    area: filters.area !== 'all' ? filters.area : undefined,
    status: filters.status !== 'all' ? filters.status : undefined,
    division: filters.division !== 'all' ? filters.division : undefined,
    termId: filters.termId ?? undefined,
    q: filters.q || undefined,
    includeDeprecated: filters.includeDeprecated ? 'true' : undefined,
    page: filters.page > 1 ? String(filters.page) : undefined,
  })
}

export function principleQueryBase(
  filters: Pick<PrincipleFilters, 'division' | 'termId' | 'q' | 'includeDeprecated'>,
) {
  return {
    ...(filters.division !== 'all' ? { division: filters.division } : {}),
    ...(filters.termId ? { termId: [filters.termId] } : {}),
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.includeDeprecated ? { includeDeprecated: true } : {}),
  }
}
