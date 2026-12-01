export const LIST_STATUSES = ['all', 'draft', 'in_review', 'approved', 'rejected', 'discarded'] as const
export const RESULTS = ['all', 'pass', 'conditional'] as const

export interface ReviewFilters {
  status: (typeof LIST_STATUSES)[number]
  result: (typeof RESULTS)[number]
  gateId: string
  systemId: string | null
  openFindings: boolean
  q: string
  /** 007: all · none · `{부문}/{코드}` */
  project: string
  page: number
}

const pick = <T extends readonly string[]>(values: T, raw: unknown, fallback: T[number]): T[number] =>
  typeof raw === 'string' && (values as readonly string[]).includes(raw) ? raw : fallback

/** 주소 쿼리 → 필터(FR-030: 필터는 주소에 남는다) */
export function filtersFrom(query: Record<string, string | string[] | undefined>): ReviewFilters {
  const one = (key: string) => {
    const v = query[key]
    return Array.isArray(v) ? v[0] : v
  }
  const page = Number(one('page'))
  return {
    status: pick(LIST_STATUSES, one('status'), 'all'),
    result: pick(RESULTS, one('result'), 'all'),
    gateId: one('gate') ?? 'all',
    systemId: one('system') ?? null,
    openFindings: one('open') === '1',
    q: one('q') ?? '',
    project: one('project') ?? 'all',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

export function urlOf(f: ReviewFilters): string {
  const params = new URLSearchParams()
  if (f.status !== 'all') params.set('status', f.status)
  if (f.result !== 'all') params.set('result', f.result)
  if (f.gateId !== 'all') params.set('gate', f.gateId)
  if (f.systemId) params.set('system', f.systemId)
  if (f.openFindings) params.set('open', '1')
  if (f.q) params.set('q', f.q)
  if (f.project !== 'all') params.set('project', f.project)
  if (f.page > 1) params.set('page', String(f.page))
  const query = params.toString()
  return query ? `/reviews?${query}` : '/reviews'
}
