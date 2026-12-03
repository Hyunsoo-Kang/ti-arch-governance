import { paramReader, type SearchParams } from '@/shared/lib/search-params'

export const CAMPAIGN_STATUSES = ['all', 'draft', 'open', 'closed'] as const

export interface CampaignFilters {
  status: (typeof CAMPAIGN_STATUSES)[number]
  division: string
  page: number
}

export function campaignFiltersFrom(query: SearchParams): CampaignFilters {
  const one = paramReader(query)
  const status = one('status')
  const page = Number(one('page'))
  return {
    status: (CAMPAIGN_STATUSES as readonly string[]).includes(status ?? '')
      ? (status as CampaignFilters['status'])
      : 'all',
    division: one('division') ?? 'all',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

export function campaignUrlOf(f: CampaignFilters, extra?: Record<string, string>): string {
  const params = new URLSearchParams()
  if (f.status !== 'all') params.set('status', f.status)
  if (f.division !== 'all') params.set('division', f.division)
  if (f.page > 1) params.set('page', String(f.page))
  for (const [k, v] of Object.entries(extra ?? {})) params.set(k, v)
  const query = params.toString()
  return query ? `/compliance/campaigns?${query}` : '/compliance/campaigns'
}

const ASSESSMENT_STAGES = [
  'draft',
  'self_submitted',
  'in_review',
  'approved',
  'waived',
  'rejected',
  'superseded',
  'discarded',
] as const
export type AssessmentStage = (typeof ASSESSMENT_STAGES)[number]

export const STAGE_TONE: Record<AssessmentStage, { bar: string; text: string }> = {
  draft: { bar: 'bg-st-draft', text: 'text-st-draft' },
  self_submitted: { bar: 'bg-link', text: 'text-link' },
  in_review: { bar: 'bg-st-review', text: 'text-st-review' },
  approved: { bar: 'bg-st-accepted', text: 'text-st-accepted' },
  waived: { bar: 'bg-st-waiver', text: 'text-st-waiver' },
  rejected: { bar: 'bg-st-rejected', text: 'text-st-rejected' },
  superseded: { bar: 'bg-st-superseded', text: 'text-st-superseded' },
  discarded: { bar: 'bg-st-deprecated', text: 'text-st-deprecated' },
}

/** 대체·폐기는 뺀다: 회차 대상 하나에 살아 있는 평가 하나 */
export function liveCounts(progress: Record<string, number>) {
  const counts = ASSESSMENT_STAGES.map((stage) => ({ stage, n: progress[stage] ?? 0 }))
  const live = counts.filter((c) => c.stage !== 'superseded' && c.stage !== 'discarded')
  const total = live.reduce((sum, c) => sum + c.n, 0)
  const done = (progress['approved'] ?? 0) + (progress['waived'] ?? 0)
  return { counts, total, done }
}

export function daysLeft(dueOn: string, now: Date = new Date()): number {
  const today = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' }))
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const [y, m, d] = dueOn.slice(0, 10).split('-').map(Number)
  return Math.round((Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) - start) / 86_400_000)
}
