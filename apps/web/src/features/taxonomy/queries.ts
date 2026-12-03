'use client'

import { queryOptions } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { sharedKeys } from '@/shared/lib/query/shared-queries'

type Scheme = Schemas['TaxonomyScheme']
export interface CatalogPageArgs {
  q: string
  includeInactive: boolean
  page: number
  pageSize: number
}
export type CatalogSearchPurpose = 'merge' | 'relation-target'

const pageQuery = ({ q, includeInactive, page, pageSize }: CatalogPageArgs) => ({
  ...(q ? { q } : {}),
  includeInactive,
  page,
  limit: pageSize,
})

export const taxonomyKeys = {
  terms: sharedKeys.terms,
  technologies: sharedKeys.technologies,
  systems: sharedKeys.systems,
  schemeTerms: (scheme: Scheme) => [...sharedKeys.terms(), scheme] as const,
  divisions: () => ['divisions'] as const,
  technology: (id: string) => [...sharedKeys.technologies(), 'one', id] as const,
  technologyPage: ({ q, includeInactive, page, pageSize }: CatalogPageArgs) =>
    [...sharedKeys.technologies(), 'admin', q, includeInactive, page, pageSize] as const,
  technologySearch: (purpose: CatalogSearchPurpose, term: string) =>
    [...sharedKeys.technologies(), purpose, term] as const,
  systemPage: ({ q, includeInactive, page, pageSize }: CatalogPageArgs) =>
    [...sharedKeys.systems(), 'admin', q, includeInactive, page, pageSize] as const,
  systemSearch: (term: string) => [...sharedKeys.systems(), 'merge', term] as const,
}

export const taxonomyQueries = {
  schemeTerms: (scheme: Scheme) =>
    queryOptions({
      queryKey: taxonomyKeys.schemeTerms(scheme),
      queryFn: () =>
        unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme, includeInactive: true } } })),
    }),
  divisions: () =>
    queryOptions({
      queryKey: taxonomyKeys.divisions(),
      queryFn: () => unwrap(api.GET('/api/v1/divisions')),
    }),
  technology: (id: string) =>
    queryOptions({
      queryKey: taxonomyKeys.technology(id),
      queryFn: () => unwrap(api.GET('/api/v1/technologies/{id}', { params: { path: { id } } })),
    }),
  technologyPage: (args: CatalogPageArgs) =>
    queryOptions({
      queryKey: taxonomyKeys.technologyPage(args),
      queryFn: () => unwrap(api.GET('/api/v1/technologies', { params: { query: pageQuery(args) } })),
    }),
  technologySearch: (purpose: CatalogSearchPurpose, term: string, limit: number) =>
    queryOptions({
      queryKey: taxonomyKeys.technologySearch(purpose, term),
      queryFn: () => unwrap(api.GET('/api/v1/technologies', { params: { query: { q: term, limit } } })),
    }),
  systemPage: (args: CatalogPageArgs) =>
    queryOptions({
      queryKey: taxonomyKeys.systemPage(args),
      queryFn: () => unwrap(api.GET('/api/v1/systems', { params: { query: pageQuery(args) } })),
    }),
  systemSearch: (term: string) =>
    queryOptions({
      queryKey: taxonomyKeys.systemSearch(term),
      queryFn: () => unwrap(api.GET('/api/v1/systems', { params: { query: { q: term, limit: 8 } } })),
    }),
}
