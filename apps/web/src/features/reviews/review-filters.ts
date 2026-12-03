import { paramReader, type SearchParams } from '@/shared/lib/search-params'
import { routes, withQuery } from '@/shared/lib/routes'

export const LIST_STATUSES = ['all', 'draft', 'in_review', 'approved', 'rejected', 'discarded'] as const
export const RESULTS = ['all', 'pass', 'conditional'] as const

export interface ReviewFilters {
  status: (typeof LIST_STATUSES)[number]
  result: (typeof RESULTS)[number]
  gateId: string
  systemId: string | null
  openFindings: boolean
  q: string
  /** all · none · `{부문}/{코드}` */
  project: string
  page: number
}

const pick = <T extends readonly string[]>(values: T, raw: unknown, fallback: T[number]): T[number] =>
  typeof raw === 'string' && (values as readonly string[]).includes(raw) ? raw : fallback

export function filtersFrom(query: SearchParams): ReviewFilters {
  const one = paramReader(query)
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
  return withQuery(routes.reviews.list(), {
    status: f.status === 'all' ? null : f.status,
    result: f.result === 'all' ? null : f.result,
    gate: f.gateId === 'all' ? null : f.gateId,
    system: f.systemId,
    open: f.openFindings ? '1' : null,
    q: f.q,
    project: f.project === 'all' ? null : f.project,
    page: f.page > 1 ? f.page : null,
  })
}
