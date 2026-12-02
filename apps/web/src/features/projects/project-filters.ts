/** 프로젝트 목록 필터(주소에 남는다). 서버 페이지도 쓰므로 클라이언트 파일과 나눈다 */
export const PROJECT_STATUSES = ['all', 'active', 'closed'] as const

export interface ProjectFilters {
  division: string
  status: (typeof PROJECT_STATUSES)[number]
  q: string
  page: number
}

export function projectFiltersFrom(query: Record<string, string | string[]>): ProjectFilters {
  const one = (k: string) => (typeof query[k] === 'string' ? query[k] : '')
  const status = PROJECT_STATUSES.find((s) => s === one('status')) ?? 'active'
  return {
    division: one('division') || 'all',
    status,
    q: one('q'),
    page: Math.max(1, Number(one('page')) || 1),
  }
}

export function projectUrlOf(f: ProjectFilters): string {
  const p = new URLSearchParams()
  if (f.division !== 'all') p.set('division', f.division)
  if (f.status !== 'active') p.set('status', f.status)
  if (f.q) p.set('q', f.q)
  if (f.page > 1) p.set('page', String(f.page))
  const s = p.toString()
  return `/projects${s ? `?${s}` : ''}`
}
