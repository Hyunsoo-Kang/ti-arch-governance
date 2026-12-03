import { normalizeTagName } from '../../taxonomy/index.js'
import { pageOf } from '../../../shared/http/pagination.js'
import type { AdrListFilter } from '../application/adr-queries.js'
import type { AdrDraftChange } from '../application/adr-writer.js'
import type { AdrScope } from '../domain/adr-body.js'
import type { AdrScopeDto, EditAdrDraftDto } from './dto/adr-draft.dto.js'
import type { ListAdrsQueryDto } from './dto/adr-query.dto.js'

export function toScope(scope: AdrScopeDto): AdrScope {
  // 부문 코드는 DTO 검증(IsIn)을 통과한 값이다
  return (
    scope.kind === 'common' ? { kind: 'common' } : { kind: 'divisions', codes: scope.codes ?? [] }
  ) as AdrScope
}

export function toListFilter(query: ListAdrsQueryDto): AdrListFilter {
  return {
    status: query.status,
    division: query.division,
    area: query.area,
    systemId: query.systemId,
    technologyId: query.technologyId,
    termId: query.termId,
    tag: query.tag ? normalizeTagName(query.tag) : undefined,
    q: query.q,
    includeRetired: query.includeRetired,
    project: query.project,
    ...pageOf(query),
  }
}

export function toDraftChange(body: EditAdrDraftDto): AdrDraftChange {
  return {
    title: body.title,
    scope: toScope(body.scope),
    context: body.context,
    drivers: body.drivers,
    options: body.options.map((o) => ({
      no: o.no,
      name: o.name,
      description: o.description,
      pros: o.pros,
      cons: o.cons,
    })),
    decision: body.decision
      ? { optionKey: body.decision.optionKey, rationale: body.decision.rationale }
      : null,
    consequences: body.consequences,
    technologyIds: body.technologyIds,
    systemIds: body.systemIds,
    grounds: body.grounds,
    supersedes: body.supersedes,
  }
}
