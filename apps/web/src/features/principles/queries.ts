'use client'

import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import type { Area } from '@/shared/lib/areas'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import {
  type PrincipleFilters,
  principleQueryBase,
  type ScopeCode,
  type StatusFilter,
} from './principle-filters'

type CatalogArea = Schemas['CatalogAreaDto']
type PrinciplePage = Schemas['PrinciplePageDto']
type CountQuery = ReturnType<typeof principleQueryBase> & {
  area?: Area
  status?: Exclude<StatusFilter, 'all'>
  limit: 1
}

const CATALOG_STALE_MS = 60_000
const CATEGORY_PAGE_SIZE = 100
const CATEGORY_MAX_PAGES = 20
const RELATED_LIMIT = 8

export const principleKeys = {
  catalog: (division: ScopeCode | 'all') => ['catalog', division] as const,
  categoriesByCode: () => ['principles', 'categories-by-code'] as const,
  count: (query: CountQuery) => ['principles', 'count', query] as const,
  page: (filters: PrincipleFilters, pageSize: number) => ['principles', filters, pageSize] as const,
  related: (term: string) => ['principle-related', term] as const,
}

const fetchCatalog = (division: ScopeCode | 'all') =>
  unwrap(api.GET('/api/v1/principles/catalog', { params: { query: division === 'all' ? {} : { division } } }))

/** 원칙마다 대표 기술 카테고리(첫 분류). 목록 API를 끝까지 넘겨 모은다 */
async function fetchCategoriesByCode(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (let page = 1; page <= CATEGORY_MAX_PAGES; page++) {
    const data = await unwrap(
      api.GET('/api/v1/principles', { params: { query: { page, limit: CATEGORY_PAGE_SIZE } } }),
    )
    for (const item of data.items) {
      const term = item.terms.find((x) => x.scheme === 'tech_category')
      if (term) out[item.code] = term.label
    }
    if (page * data.limit >= data.total) break
  }
  return out
}

export function useCatalog(division: ScopeCode | 'all', initialData?: CatalogArea[]) {
  return useQuery({
    queryKey: principleKeys.catalog(division),
    initialData,
    queryFn: () => fetchCatalog(division),
  })
}

export function useAllCatalog() {
  return useQuery({
    queryKey: principleKeys.catalog('all'),
    queryFn: () => fetchCatalog('all'),
    staleTime: CATALOG_STALE_MS,
  })
}

export function useCategoriesByCode() {
  return useQuery({
    queryKey: principleKeys.categoriesByCode(),
    queryFn: fetchCategoriesByCode,
    staleTime: CATALOG_STALE_MS,
  })
}

export function useTechCategories() {
  return useQuery(sharedQueries.termsByScheme('tech_category'))
}

export function usePrinciplePage(filters: PrincipleFilters, pageSize: number, enabled: boolean) {
  return useQuery({
    queryKey: principleKeys.page(filters, pageSize),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: (): Promise<PrinciplePage> =>
      unwrap(
        api.GET('/api/v1/principles', {
          params: {
            query: {
              ...(filters.area !== 'all' ? { area: filters.area } : {}),
              ...(filters.status !== 'all' ? { status: filters.status } : {}),
              ...principleQueryBase(filters),
              page: filters.page,
              limit: pageSize,
            },
          },
        }),
      ),
  })
}

export const principleCountQuery = (query: CountQuery) =>
  queryOptions({
    queryKey: principleKeys.count(query),
    placeholderData: keepPreviousData,
    queryFn: async () => (await unwrap(api.GET('/api/v1/principles', { params: { query } }))).total,
  })

export function useRelatedSearch(term: string) {
  return useQuery({
    queryKey: principleKeys.related(term),
    enabled: term.length > 0,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/artifacts', { params: { query: { type: 'PRN', q: term, limit: RELATED_LIMIT } } }),
      ),
  })
}
