/** 프로젝트 목록 필터(주소에 남는다). 서버 페이지도 쓰므로 클라이언트 파일과 나눈다 */
export const PROJECT_STATUSES = ['all', 'active', 'closed'] as const
export const PROJECT_PHASES = [
  'planning',
  'analysis',
  'design',
  'build',
  'test',
  'transition',
  'operation',
] as const
export const HEALTH_LEVELS = ['risk', 'watch', 'ok'] as const
export const PROJECT_SORTS = ['health', 'activity', 'ends', 'name'] as const
export const PROJECT_VIEWS = ['rows', 'table'] as const

export type ProjectPhase = (typeof PROJECT_PHASES)[number]
export type HealthLevel = (typeof HEALTH_LEVELS)[number]

export interface ProjectFilters {
  division: string
  status: (typeof PROJECT_STATUSES)[number]
  phase: ProjectPhase | 'all'
  health: HealthLevel | 'all'
  sort: (typeof PROJECT_SORTS)[number]
  view: (typeof PROJECT_VIEWS)[number]
  q: string
  page: number
}

const pick = <T extends string>(values: readonly T[], value: string, fallback: T): T =>
  values.find((v) => v === value) ?? fallback

export function projectFiltersFrom(query: Record<string, string | string[]>): ProjectFilters {
  const one = (k: string) => (typeof query[k] === 'string' ? query[k] : '')
  return {
    division: one('division') || 'all',
    status: pick(PROJECT_STATUSES, one('status'), 'active'),
    phase: pick<ProjectPhase | 'all'>(PROJECT_PHASES, one('phase'), 'all'),
    health: pick<HealthLevel | 'all'>(HEALTH_LEVELS, one('health'), 'all'),
    sort: pick(PROJECT_SORTS, one('sort'), 'health'),
    view: pick(PROJECT_VIEWS, one('view'), 'rows'),
    q: one('q'),
    page: Math.max(1, Number(one('page')) || 1),
  }
}

export function projectUrlOf(f: ProjectFilters): string {
  const p = new URLSearchParams()
  if (f.division !== 'all') p.set('division', f.division)
  if (f.status !== 'active') p.set('status', f.status)
  if (f.phase !== 'all') p.set('phase', f.phase)
  if (f.health !== 'all') p.set('health', f.health)
  if (f.sort !== 'health') p.set('sort', f.sort)
  if (f.view !== 'rows') p.set('view', f.view)
  if (f.q) p.set('q', f.q)
  if (f.page > 1) p.set('page', String(f.page))
  const s = p.toString()
  return `/projects${s ? `?${s}` : ''}`
}
