'use client'

import { queryOptions } from '@tanstack/react-query'
import type { paths, Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import type { BaselineFilters } from './baseline-filters'
import type { RadarFilters } from './radar-filters'

type StackUsageDivision = NonNullable<
  NonNullable<paths['/api/v1/stack-usage']['get']['parameters']['query']>['division']
>

type VersionPath = { code: string; versionNo: number }

export const baselineKeys = {
  list: (filters: BaselineFilters, pageSize: number) => ['baselines', filters, pageSize] as const,
  groundsCandidates: (path: VersionPath, term: string) =>
    ['grounds-candidates', path.code, path.versionNo, term] as const,
  baseCandidates: (path: VersionPath) => ['base-candidates', path.code, path.versionNo] as const,
  radar: (filters: RadarFilters) => ['radar', filters] as const,
  stackUsage: (division: string) => ['stack-usage', division] as const,
}

export const baselineQueries = {
  list: (filters: BaselineFilters, pageSize: number) =>
    queryOptions({
      queryKey: baselineKeys.list(filters, pageSize),
      queryFn: (): Promise<Schemas['BaselinePageDto']> =>
        unwrap(
          api.GET('/api/v1/baselines', {
            params: {
              query: {
                ...(filters.area !== 'all' ? { area: filters.area } : {}),
                ...(filters.status !== 'all' ? { status: filters.status } : {}),
                ...(filters.division !== 'all' ? { division: filters.division } : {}),
                ...(filters.clientId ? { clientId: filters.clientId } : {}),
                ...(filters.termId ? { termId: [filters.termId] } : {}),
                ...(filters.q ? { q: filters.q } : {}),
                ...(filters.includeDeprecated ? { includeDeprecated: true } : {}),
                page: filters.page,
                limit: pageSize,
              },
            },
          }),
        ),
    }),
  groundsCandidates: (path: VersionPath, term: string) =>
    queryOptions({
      queryKey: baselineKeys.groundsCandidates(path, term),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/baselines/{code}/versions/{versionNo}/grounds-candidates', {
            params: { path, query: term ? { q: term } : {} },
          }),
        ),
    }),
  baseCandidates: (path: VersionPath) =>
    queryOptions({
      queryKey: baselineKeys.baseCandidates(path),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/baselines/{code}/versions/{versionNo}/base-candidates', { params: { path } }),
        ),
    }),
  radar: (filters: RadarFilters) =>
    queryOptions({
      queryKey: baselineKeys.radar(filters),
      queryFn: (): Promise<Schemas['RadarDto']> =>
        unwrap(
          api.GET('/api/v1/baselines/radar', {
            params: {
              query: {
                ...(filters.area !== 'all' ? { area: filters.area } : {}),
                ...(filters.division !== 'all' ? { division: filters.division } : {}),
                ...(filters.clientId ? { clientId: filters.clientId } : {}),
              },
            },
          }),
        ),
    }),
  /** 049 시스템 서버 구성에 깔린 기술(기술별, 볼 수 있는 부문만). 전사 공통·전체면 모든 부문 */
  stackUsage: (division: string) =>
    queryOptions({
      queryKey: baselineKeys.stackUsage(division),
      queryFn: (): Promise<Schemas['StackUsageDto']> =>
        unwrap(
          api.GET('/api/v1/stack-usage', {
            params: {
              query:
                division !== 'all' && division !== 'COMMON'
                  ? { division: division as StackUsageDivision }
                  : {},
            },
          }),
        ),
    }),
}
