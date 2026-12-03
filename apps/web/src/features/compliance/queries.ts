'use client'

import { queryOptions } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import type { CampaignFilters } from './campaigns/campaign-filters'
import { type AssessmentFilters, apiQuery } from './dashboard/list-filters'

const OPTIONS_STALE_MS = 60_000

type CampaignQuery = Pick<CampaignFilters, 'status' | 'division'>

export const complianceKeys = {
  assessments: (filters: AssessmentFilters, pageSize: number) =>
    ['compliance-assessments', filters, pageSize] as const,
  version: (code: string, versionNo: number) => ['cmp-version', code, versionNo] as const,
  readiness: (code: string) => ['cmp-readiness', code] as const,
  actions: (code: string) => ['cmp-actions', code] as const,
  stageCandidates: (code: string, versionNo: number) => ['cmp-stage-candidates', code, versionNo] as const,
  evidence: (code: string, versionNo: number) => ['cmp-evidence', code, versionNo] as const,
  prejudgment: (code: string, versionNo: number) => ['cmp-prejudgment', code, versionNo] as const,
  groundJudgments: (code: string, itemNo: number | null) =>
    ['compliance-ground-judgments', code, itemNo] as const,
  assigneeOptions: (systemId: string) => ['cmp-assignee-options', systemId] as const,
  campaigns: () => ['cmp-campaigns'] as const,
  campaignList: (query: CampaignQuery) => [...complianceKeys.campaigns(), query] as const,
  campaign: (id: string) => ['cmp-campaign', id] as const,
  targetOptions: (campaignId: string) => ['cmp-target-options', campaignId] as const,
  templates: () => ['cmp-templates'] as const,
  templateVersion: (id: string, versionNo: number) => ['cmp-template-version', id, versionNo] as const,
  groundCandidates: (term: string) => ['cmp-ground-candidates', term] as const,
  baselineItems: (code: string, versionNo: number) => ['cmp-baseline-items', code, versionNo] as const,
}

const versionPath = (code: string, versionNo: number) => ({ params: { path: { code, versionNo } } })

export const complianceQueries = {
  assessments: (filters: AssessmentFilters, pageSize: number) =>
    queryOptions({
      queryKey: complianceKeys.assessments(filters, pageSize),
      queryFn: (): Promise<Schemas['AssessmentPageDto']> =>
        unwrap(
          api.GET('/api/v1/compliance/assessments', {
            params: { query: { ...apiQuery(filters), page: filters.page, limit: pageSize } },
          }),
        ),
    }),
  version: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: complianceKeys.version(code, versionNo),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', versionPath(code, versionNo)),
        ),
    }),
  readiness: (code: string) =>
    queryOptions({
      queryKey: complianceKeys.readiness(code),
      queryFn: () =>
        unwrap(api.GET('/api/v1/compliance/assessments/{code}/readiness', { params: { path: { code } } })),
    }),
  actions: (code: string) =>
    queryOptions({
      queryKey: complianceKeys.actions(code),
      queryFn: () =>
        unwrap(api.GET('/api/v1/compliance/assessments/{code}/actions', { params: { path: { code } } })),
    }),
  stageCandidates: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: complianceKeys.stageCandidates(code, versionNo),
      queryFn: () =>
        unwrap(
          api.GET(
            '/api/v1/compliance/assessments/{code}/versions/{versionNo}/stage-candidates',
            versionPath(code, versionNo),
          ),
        ),
    }),
  evidence: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: complianceKeys.evidence(code, versionNo),
      staleTime: OPTIONS_STALE_MS,
      queryFn: async () => {
        const list = await unwrap(
          api.GET(
            '/api/v1/compliance/assessments/{code}/versions/{versionNo}/evidence-candidates',
            versionPath(code, versionNo),
          ),
        )
        return new Map(list.map((c) => [c.key, c] as const))
      },
    }),
  prejudgment: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: complianceKeys.prejudgment(code, versionNo),
      queryFn: () =>
        unwrap(
          api.GET(
            '/api/v1/advisor/compliance/assessments/{code}/versions/{versionNo}/prejudgment',
            versionPath(code, versionNo),
          ),
        ),
    }),
  groundJudgments: (code: string, itemNo: number | null) =>
    queryOptions({
      queryKey: complianceKeys.groundJudgments(code, itemNo),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/compliance/grounds/{code}/judgments', {
            params: { path: { code }, query: itemNo === null ? {} : { itemNo } },
          }),
        ),
    }),
  assigneeOptions: (systemId: string) =>
    queryOptions({
      queryKey: complianceKeys.assigneeOptions(systemId),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/compliance/assignee-options', { params: { query: { systemId: [systemId] } } }),
        ),
    }),
  campaigns: (query: CampaignQuery) =>
    queryOptions({
      queryKey: complianceKeys.campaignList(query),
      queryFn: (): Promise<Schemas['CampaignDto'][]> =>
        unwrap(
          api.GET('/api/v1/compliance/campaigns', {
            params: {
              query: {
                ...(query.status !== 'all' ? { status: query.status } : {}),
                ...(query.division !== 'all' ? { division: query.division } : {}),
              },
            },
          }),
        ),
    }),
  campaign: (id: string) =>
    queryOptions({
      queryKey: complianceKeys.campaign(id),
      queryFn: () => unwrap(api.GET('/api/v1/compliance/campaigns/{id}', { params: { path: { id } } })),
    }),
  targetOptions: (campaignId: string) =>
    queryOptions({
      queryKey: complianceKeys.targetOptions(campaignId),
      staleTime: OPTIONS_STALE_MS,
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/compliance/campaigns/{id}/target-options', {
            params: { path: { id: campaignId } },
          }),
        ),
    }),
  templates: () =>
    queryOptions({
      queryKey: complianceKeys.templates(),
      queryFn: () => unwrap(api.GET('/api/v1/compliance/templates')),
    }),
  templateVersion: (id: string, versionNo: number) =>
    queryOptions({
      queryKey: complianceKeys.templateVersion(id, versionNo),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/compliance/templates/{id}', { params: { path: { id }, query: { versionNo } } }),
        ),
    }),
  groundCandidates: (term: string) =>
    queryOptions({
      queryKey: complianceKeys.groundCandidates(term),
      queryFn: () =>
        unwrap(api.GET('/api/v1/reviews/ground-candidates', { params: { query: term ? { q: term } : {} } })),
    }),
  baselineItems: (code: string, versionNo: number) =>
    queryOptions({
      queryKey: complianceKeys.baselineItems(code, versionNo),
      queryFn: () =>
        unwrap(api.GET('/api/v1/baselines/{code}/versions/{versionNo}', versionPath(code, versionNo))),
    }),
}
