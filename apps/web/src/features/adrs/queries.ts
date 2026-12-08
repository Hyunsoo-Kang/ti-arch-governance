'use client'

import { queryOptions } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import type { AdrFilters } from './adr-filters'

type VersionPath = { code: string; versionNo: number }
type TimelineTarget = { kind: 'system' | 'technology'; id: string }

const SUGGESTION_POOL = 100
const SUGGESTION_STALE_MS = 60_000

export const adrKeys = {
  list: (filters: AdrFilters, pageSize: number) => ['adrs', filters, pageSize] as const,
  groundsCandidates: (path: VersionPath, term: string) =>
    ['adr-grounds-candidates', path.code, path.versionNo, term] as const,
  supersedeCandidates: (path: VersionPath, term: string) =>
    ['adr-supersede-candidates', path.code, path.versionNo, term] as const,
  timeline: (target: TimelineTarget | null) => ['adr-timeline', target?.kind, target?.id] as const,
  timelineSuggestions: () => ['adr-timeline-suggestions'] as const,
}

function listQuery(filters: AdrFilters, pageSize: number) {
  return {
    ...(filters.status !== 'all' ? { status: filters.status } : {}),
    ...(filters.area !== 'all' ? { area: filters.area } : {}),
    ...(filters.division !== 'all' ? { division: filters.division } : {}),
    ...(filters.clientId ? { clientId: filters.clientId } : {}),
    ...(filters.technology ? { technologyId: filters.technology.id } : {}),
    ...(filters.system ? { systemId: filters.system.id } : {}),
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.includeRetired ? { includeRetired: true } : {}),
    ...(filters.project !== 'all' ? { project: filters.project } : {}),
    page: filters.page,
    limit: pageSize,
  }
}

export const adrQueries = {
  list: (filters: AdrFilters, pageSize: number) =>
    queryOptions({
      queryKey: adrKeys.list(filters, pageSize),
      queryFn: (): Promise<Schemas['AdrPageDto']> =>
        unwrap(api.GET('/api/v1/adrs', { params: { query: listQuery(filters, pageSize) } })),
    }),
  groundsCandidates: (path: VersionPath, term: string) =>
    queryOptions({
      queryKey: adrKeys.groundsCandidates(path, term),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/adrs/{code}/versions/{versionNo}/grounds-candidates', {
            params: { path, query: term ? { q: term } : {} },
          }),
        ),
    }),
  supersedeCandidates: (path: VersionPath, term: string) =>
    queryOptions({
      queryKey: adrKeys.supersedeCandidates(path, term),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/adrs/{code}/versions/{versionNo}/supersede-candidates', {
            params: { path, query: term ? { q: term } : {} },
          }),
        ),
    }),
  timeline: (target: TimelineTarget | null) =>
    queryOptions({
      queryKey: adrKeys.timeline(target),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/adrs/timeline', {
            params: {
              query: target?.kind === 'system' ? { systemId: target.id } : { technologyId: target?.id ?? '' },
            },
          }),
        ),
    }),
  timelineSuggestions: () =>
    queryOptions({
      queryKey: adrKeys.timelineSuggestions(),
      staleTime: SUGGESTION_STALE_MS,
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/adrs', {
            params: { query: { status: 'approved', includeRetired: true, limit: SUGGESTION_POOL } },
          }),
        ),
    }),
}
