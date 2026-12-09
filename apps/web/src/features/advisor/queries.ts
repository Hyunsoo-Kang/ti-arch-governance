'use client'

import { queryOptions, useQuery } from '@tanstack/react-query'
import type { paths } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { REQUEST_POLL_MS } from './advisor-constants'
import { isRunning } from './request-status'

export type RequestListQuery = NonNullable<paths['/api/v1/advisor/requests']['get']['parameters']['query']>
export type MetricsQuery = { from: string; to: string }
export type GapsQuery = NonNullable<paths['/api/v1/advisor/knowledge-gaps']['get']['parameters']['query']>

export const advisorKeys = {
  request: (id: string | null) => ['advisor-request', id] as const,
  requests: (query: RequestListQuery) => ['advisor-requests', query] as const,
  usage: () => ['advisor-usage'] as const,
  metrics: (query: MetricsQuery) => ['advisor-metrics', query] as const,
  trace: (id: string) => ['advisor-trace', id] as const,
  traceLive: (id: string) => ['advisor-trace-live', id] as const,
  lastCheck: (target: string) => ['advisor-last-check', target] as const,
  scores: (id: string) => ['advisor-request-scores', id] as const,
  provenance: (code: string, versionNo: number) => ['advisor-provenance', code, versionNo] as const,
  gaps: (query: GapsQuery) => ['advisor-gaps', query] as const,
  followUp: (id: string) => ['advisor-follow-up', id] as const,
  proposal: (id: string, release?: number) =>
    release === undefined
      ? (['advisor-proposal', id] as const)
      : (['advisor-proposal', id, release] as const),
}

const fetchRequest = (id: string) =>
  unwrap(api.GET('/api/v1/advisor/requests/{id}', { params: { path: { id } } }))

const fetchTrace = (id: string) =>
  unwrap(api.GET('/api/v1/advisor/requests/{id}/trace', { params: { path: { id } } }))

export const advisorQueries = {
  /** 054 제안 초안. 쓰는 중인 장이 있으면 폴링(다시 쓰기) */
  proposal: (id: string, release?: number) =>
    queryOptions({
      queryKey: advisorKeys.proposal(id, release),
      refetchInterval: (q) =>
        isRunning(q.state.data?.status) || q.state.data?.sections.some((s) => s.status === 'writing')
          ? REQUEST_POLL_MS
          : false,
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/advisor/requests/{id}/proposal', {
            params: { path: { id }, query: release === undefined ? {} : { release } },
          }),
        ),
    }),
  request: (id: string | null) =>
    queryOptions({
      queryKey: advisorKeys.request(id),
      enabled: id !== null,
      refetchInterval: (q) => (isRunning(q.state.data?.status) ? REQUEST_POLL_MS : false),
      queryFn: () => fetchRequest(id ?? ''),
    }),
  requests: (query: RequestListQuery) =>
    queryOptions({
      queryKey: advisorKeys.requests(query),
      queryFn: () => unwrap(api.GET('/api/v1/advisor/requests', { params: { query } })),
    }),
  usage: () =>
    queryOptions({
      queryKey: advisorKeys.usage(),
      queryFn: () => unwrap(api.GET('/api/v1/advisor/requests', { params: { query: { limit: 1 } } })),
    }),
  metrics: (query: MetricsQuery) =>
    queryOptions({
      queryKey: advisorKeys.metrics(query),
      queryFn: () => unwrap(api.GET('/api/v1/admin/ai/metrics', { params: { query } })),
    }),
  trace: (id: string) => queryOptions({ queryKey: advisorKeys.trace(id), queryFn: () => fetchTrace(id) }),
  /** 050 권고 이후 추적 — ADR 상태는 볼 때마다 지금 것 */
  followUp: (id: string) =>
    queryOptions({
      queryKey: advisorKeys.followUp(id),
      queryFn: () => unwrap(api.GET('/api/v1/advisor/requests/{id}/follow-up', { params: { path: { id } } })),
    }),
  traceLive: (id: string) =>
    queryOptions({ queryKey: advisorKeys.traceLive(id), queryFn: () => fetchTrace(id) }),
  lastCheck: (target: string) => {
    const [code = '', versionNo] = target.split('@v')
    return queryOptions({
      queryKey: advisorKeys.lastCheck(target),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/advisor/drafts/{code}/v/{versionNo}/last-check', {
            params: { path: { code, versionNo: Number(versionNo) } },
          }),
        ),
    })
  },
  gaps: (query: GapsQuery) =>
    queryOptions({
      queryKey: advisorKeys.gaps(query),
      queryFn: () => unwrap(api.GET('/api/v1/advisor/knowledge-gaps', { params: { query } })),
    }),
  scores: (id: string) =>
    queryOptions({
      queryKey: advisorKeys.scores(id),
      queryFn: () => unwrap(api.GET('/api/v1/advisor/requests/{id}/scores', { params: { path: { id } } })),
    }),
  provenance: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: advisorKeys.provenance(code, versionNo),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/advisor/drafts/{code}/v/{versionNo}/provenance', {
            params: { path: { code, versionNo } },
          }),
        ),
    }),
}

/** 같은 기간은 설정·현황 탭이 캐시를 나눠 쓴다 */
export function useAiMetrics(from: string, to: string) {
  return useQuery(advisorQueries.metrics({ from, to }))
}
