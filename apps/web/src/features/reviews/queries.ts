'use client'

import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { sharedKeys } from '@/shared/lib/query/shared-queries'
import type { ReviewFilters } from './review-filters'

export const reviewKeys = {
  list: (filters: ReviewFilters, pageSize: number) => ['reviews', filters, pageSize] as const,
  readiness: (code: string) => ['review-readiness', code] as const,
  findings: (code: string) => ['review-findings', code] as const,
  findingAssignees: (code: string) => ['finding-assignees', code] as const,
  stageCandidates: (code: string, versionNo: number) => ['stage-candidates', code, versionNo] as const,
  groundCandidates: (systemId: string | null | undefined, term: string) =>
    ['review-ground-candidates', systemId, term] as const,
  cycles: (systemId: string | undefined) => ['review-cycles', systemId] as const,
  gates: sharedKeys.reviewGates,
  gateChecklist: (gateId: string | null, versionNo: number | null | undefined) =>
    ['review-gate-checklist', gateId, versionNo] as const,
  gateLine: (gateId: string | null, versionNo: number | null | undefined) =>
    ['review-gate-line', gateId, versionNo] as const,
}

export const reviewQueries = {
  list: (filters: ReviewFilters, pageSize: number) =>
    queryOptions({
      queryKey: reviewKeys.list(filters, pageSize),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/reviews', {
            params: {
              query: {
                ...(filters.status !== 'all' ? { status: filters.status } : {}),
                ...(filters.result !== 'all' ? { result: filters.result } : {}),
                ...(filters.gateId !== 'all' ? { gateId: filters.gateId } : {}),
                ...(filters.systemId ? { systemId: filters.systemId } : {}),
                ...(filters.openFindings ? { openFindings: true } : {}),
                ...(filters.q ? { q: filters.q } : {}),
                ...(filters.project !== 'all' ? { project: filters.project } : {}),
                page: filters.page,
                limit: pageSize,
              },
            },
          }),
        ),
    }),
  readiness: (code: string) =>
    queryOptions({
      queryKey: reviewKeys.readiness(code),
      queryFn: () => unwrap(api.GET('/api/v1/reviews/{code}/readiness', { params: { path: { code } } })),
    }),
  findings: (code: string) =>
    queryOptions({
      queryKey: reviewKeys.findings(code),
      queryFn: () => unwrap(api.GET('/api/v1/reviews/{code}/findings', { params: { path: { code } } })),
    }),
  findingAssignees: (code: string) =>
    queryOptions({
      queryKey: reviewKeys.findingAssignees(code),
      queryFn: () =>
        unwrap(api.GET('/api/v1/reviews/{code}/finding-assignees', { params: { path: { code } } })),
    }),
  stageCandidates: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: reviewKeys.stageCandidates(code, versionNo),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/reviews/{code}/versions/{versionNo}/stage-candidates', {
            params: { path: { code, versionNo } },
          }),
        ),
    }),
  groundCandidates: (systemId: string | null | undefined, term: string) =>
    queryOptions({
      queryKey: reviewKeys.groundCandidates(systemId, term),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/reviews/ground-candidates', {
            params: { query: { ...(systemId ? { systemId } : {}), ...(term ? { q: term } : {}) } },
          }),
        ),
    }),
  cycles: (systemId: string | undefined) =>
    queryOptions({
      queryKey: reviewKeys.cycles(systemId),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/systems/{systemId}/review-cycles', {
            params: { path: { systemId: systemId ?? '' } },
          }),
        ),
    }),
  gates: () =>
    queryOptions({
      queryKey: reviewKeys.gates(),
      queryFn: () => unwrap(api.GET('/api/v1/review-gates')),
    }),
  gateChecklist: (gateId: string | null, versionNo: number | null | undefined) =>
    queryOptions({
      queryKey: reviewKeys.gateChecklist(gateId, versionNo),
      queryFn: () =>
        gateId && versionNo
          ? unwrap(api.GET('/api/v1/review-gates/{gateId}/checklist', { params: { path: { gateId } } }))
          : null,
    }),
  gateLine: (gateId: string | null, versionNo: number | null | undefined) =>
    queryOptions({
      queryKey: reviewKeys.gateLine(gateId, versionNo),
      queryFn: () =>
        gateId && versionNo
          ? unwrap(api.GET('/api/v1/review-gates/{gateId}/approval-line', { params: { path: { gateId } } }))
          : null,
    }),
}
