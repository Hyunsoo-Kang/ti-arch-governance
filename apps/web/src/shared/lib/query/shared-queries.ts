'use client'

import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

type TermScheme = Schemas['TaxonomyScheme']

const SEARCH_LIMIT = 8
const OPTIONS_LIMIT = 100
const OPTIONS_STALE_MS = 60_000

export const sharedKeys = {
  me: () => ['me'] as const,
  terms: () => ['terms'] as const,
  technologies: () => ['technologies'] as const,
  systems: () => ['systems'] as const,
  reviewGates: () => ['review-gates'] as const,
  activeProjects: () => ['project-options'] as const,
  allProjects: () => ['project-options-all'] as const,
}

export const sharedQueries = {
  me: () =>
    queryOptions({
      queryKey: sharedKeys.me(),
      staleTime: OPTIONS_STALE_MS,
      queryFn: () => unwrap(api.GET('/api/v1/me')),
    }),
  termsByScheme: (scheme: TermScheme) =>
    queryOptions({
      queryKey: [...sharedKeys.terms(), scheme],
      queryFn: () => unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme } } })),
    }),
  technologySearch: (term: string, categoryId?: string) =>
    queryOptions({
      queryKey: [...sharedKeys.technologies(), term, categoryId ?? null],
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/technologies', {
            params: { query: { q: term, limit: SEARCH_LIMIT, ...(categoryId ? { categoryId } : {}) } },
          }),
        ),
    }),
  /** 051 검색어 없이 펼친 기술 목록 — 대분류로 좁힐 수 있다(이름 순, 쪽 단위로 이어 받기) */
  technologyBrowse: (categoryId?: string) =>
    infiniteQueryOptions({
      queryKey: [...sharedKeys.technologies(), 'browse', categoryId ?? null],
      initialPageParam: 1,
      queryFn: ({ pageParam }) =>
        unwrap(
          api.GET('/api/v1/technologies', {
            params: {
              query: { page: pageParam, limit: OPTIONS_LIMIT, ...(categoryId ? { categoryId } : {}) },
            },
          }),
        ),
      getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
      staleTime: OPTIONS_STALE_MS,
    }),
  systemSearch: (term: string) =>
    queryOptions({
      queryKey: [...sharedKeys.systems(), term],
      queryFn: () =>
        unwrap(api.GET('/api/v1/systems', { params: { query: { q: term, limit: SEARCH_LIMIT } } })),
    }),
  /** 검색어 없이 펼친 전체 시스템 목록(이름 순, 쪽 단위로 이어 받기) */
  /** 045 시스템 서버 구성과 버전별 지원 종료·취약점 */
  systemStack: (id: string) =>
    queryOptions({
      queryKey: [...sharedKeys.systems(), 'stack', id],
      queryFn: () => unwrap(api.GET('/api/v1/systems/{id}/stack', { params: { path: { id } } })),
    }),
  systemBrowse: () =>
    infiniteQueryOptions({
      queryKey: [...sharedKeys.systems(), 'browse'],
      initialPageParam: 1,
      queryFn: ({ pageParam }) =>
        unwrap(api.GET('/api/v1/systems', { params: { query: { page: pageParam, limit: OPTIONS_LIMIT } } })),
      getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
      staleTime: OPTIONS_STALE_MS,
    }),
  activeProjects: () =>
    queryOptions({
      queryKey: sharedKeys.activeProjects(),
      staleTime: OPTIONS_STALE_MS,
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/projects', {
            params: { query: { status: 'active', sort: 'activity', limit: OPTIONS_LIMIT } },
          }),
        ),
    }),
  allProjects: () =>
    queryOptions({
      queryKey: sharedKeys.allProjects(),
      staleTime: OPTIONS_STALE_MS,
      queryFn: () => unwrap(api.GET('/api/v1/projects', { params: { query: { limit: OPTIONS_LIMIT } } })),
    }),
  tagSuggest: (term: string) =>
    queryOptions({
      queryKey: ['tag-suggest', term],
      queryFn: () => unwrap(api.GET('/api/v1/tags/suggest', { params: { query: { q: term } } })),
    }),
  technologyDecisionCounts: (ids: string[]) =>
    queryOptions({
      queryKey: ['technology-decision-counts', ids],
      staleTime: OPTIONS_STALE_MS,
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/adrs/technology-decision-counts', { params: { query: { ids: ids.join(',') } } }),
        ),
    }),
}
