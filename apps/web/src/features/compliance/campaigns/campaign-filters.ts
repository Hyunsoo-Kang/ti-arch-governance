export const CAMPAIGN_STATUSES = ['all', 'draft', 'open', 'closed'] as const

export interface CampaignFilters {
  status: (typeof CAMPAIGN_STATUSES)[number]
  division: string
  page: number
}

/** 주소 쿼리 → 필터(필터는 주소에 남는다) */
export function campaignFiltersFrom(query: Record<string, string | string[] | undefined>): CampaignFilters {
  const one = (key: string) => {
    const v = query[key]
    return Array.isArray(v) ? v[0] : v
  }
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

/** 평가 단계(표시 순서). 진행 막대·건수가 이 순서를 쓴다 */
export const ASSESSMENT_STAGES = [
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

/** 진행 건수 합(대체·폐기는 뺀다: 회차 대상 하나에 살아 있는 평가 하나) */
export function liveCounts(progress: Record<string, number>) {
  const counts = ASSESSMENT_STAGES.map((stage) => ({ stage, n: progress[stage] ?? 0 }))
  const live = counts.filter((c) => c.stage !== 'superseded' && c.stage !== 'discarded')
  const total = live.reduce((sum, c) => sum + c.n, 0)
  const done = (progress['approved'] ?? 0) + (progress['waived'] ?? 0)
  return { counts, total, done }
}

/** 마감까지 남은 날(KST 날짜 기준). 음수면 지남 */
export function daysLeft(dueOn: string, now: Date = new Date()): number {
  const today = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' }))
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const [y, m, d] = dueOn.slice(0, 10).split('-').map(Number)
  return Math.round((Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) - start) / 86_400_000)
}
