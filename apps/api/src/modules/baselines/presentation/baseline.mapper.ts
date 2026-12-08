import { pageOf } from '../../../shared/http/pagination.js'
import { normalizeTagName } from '../../taxonomy/index.js'
import type { BaselineListFilter } from '../application/baseline-queries.js'
import type { BaselineDraftChange } from '../application/baseline-writer.js'
import type { BaselineScope, ItemInput } from '../domain/baseline-body.js'
import type { BaselineScopeDto, EditBaselineDraftDto, ItemInputDto } from './dto/baseline-draft.dto.js'
import type { ListBaselinesQueryDto } from './dto/baseline-list.dto.js'

export function toScope(scope: BaselineScopeDto): BaselineScope {
  // 부문 코드는 DTO 검증(IsIn)을 통과한 값이다. 고객사 범위의 부문(codes)은 컨트롤러가 ScopeResolver로 채운다
  return (
    scope.kind === 'common'
      ? { kind: 'common' }
      : scope.kind === 'clients'
        ? { kind: 'clients', ids: scope.ids ?? [], codes: [] }
        : { kind: 'divisions', codes: scope.codes ?? [] }
  ) as BaselineScope
}

export function toListFilter(query: ListBaselinesQueryDto): BaselineListFilter {
  return {
    area: query.area,
    status: query.status,
    division: query.division,
    clientId: query.clientId,
    termIds: query.termId,
    tags: query.tag?.map(normalizeTagName),
    q: query.q,
    includeDeprecated: query.includeDeprecated,
    ...pageOf(query),
  }
}

function toItem(item: ItemInputDto): ItemInput {
  return {
    no: item.no,
    technologyId: item.technologyId,
    categoryId: item.categoryId,
    minVersion: item.minVersion ?? null,
    maxVersion: item.maxVersion ?? null,
    level: item.level,
    sunsetOn: item.sunsetOn ?? null,
    description: item.description ?? '',
    replacementNo: item.replacementNo ?? null,
    specs: (item.specs ?? []).map((spec) => ({
      key: spec.key ?? null,
      label: spec.label ?? null,
      value: spec.value,
    })),
  }
}

export function toDraftChange(body: EditBaselineDraftDto): BaselineDraftChange {
  return {
    name: body.name,
    scope: toScope(body.scope),
    overview: body.overview,
    grounds: body.grounds,
    base: body.base ?? null,
    items: body.items.map(toItem),
  }
}
