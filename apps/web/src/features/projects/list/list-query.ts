import type { Schemas } from '@tig/api-client'
import type { ProjectFilters } from '../project-filters'
import type { ProjectListQuery } from '../queries'

export function listQueryOf(
  f: ProjectFilters,
  limit: number,
  divisions: { code: Schemas['DivisionCode'] }[],
): ProjectListQuery {
  const division = divisions.find((d) => d.code === f.division)?.code
  return {
    ...(division ? { division } : {}),
    ...(f.status !== 'all' ? { status: f.status } : {}),
    ...(f.phase !== 'all' ? { phase: f.phase } : {}),
    ...(f.health !== 'all' ? { health: f.health } : {}),
    ...(f.sort !== 'health' ? { sort: f.sort } : {}),
    ...(f.q ? { q: f.q } : {}),
    page: f.page,
    limit,
  }
}

export function rowRange(total: number, page: number, pageSize: number) {
  return {
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    from: total > 0 ? (page - 1) * pageSize + 1 : 0,
    to: Math.min(total, page * pageSize),
  }
}
