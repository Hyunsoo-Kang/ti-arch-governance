import {
  type ArchitectArea,
  areasOf,
  authorize,
  type DivisionCode,
  forbiddenScopeChanges,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { type AdrScope, scopeSchema } from '../domain/adr-body.js'
import { isAdrArchitect, isProposer } from './adr-access.js'

export function checkScope(scope: AdrScope): AdrScope {
  const parsed = scopeSchema.safeParse(scope)
  if (!parsed.success) throw invalidField('scope', '적용 범위는 전사 공통 또는 사업부문 1개 이상입니다')
  const value = parsed.data
  return value.kind === 'divisions' ? { kind: 'divisions', codes: [...new Set(value.codes)].sort() } : value
}

/** 아키텍트는 자기 영역·범위로, 공통개발·수행팀은 자기 부문에 제안으로 만든다(FR-001, ADR-0021). 아키텍트면 true. */
export function checkCreator(
  actor: Subject,
  area: ArchitectArea,
  divisions: readonly DivisionCode[],
): boolean {
  if (!areasOf(actor).includes(area)) {
    if (!isProposer(actor)) throw new DomainError('forbidden', 'ADR 작성 권한 없음')
    return false
  }
  if (forbiddenScopeChanges(actor, area, [], divisions).length > 0)
    throw new DomainError('forbidden', '권한 없는 사업부문')
  return true
}

export function checkScopeChange(
  actor: Subject,
  area: ArchitectArea,
  current: readonly DivisionCode[],
  before: readonly DivisionCode[],
  after: readonly DivisionCode[],
): void {
  if (isAdrArchitect(actor, area, current)) {
    if (forbiddenScopeChanges(actor, area, before, after).length > 0)
      throw new DomainError('forbidden', '권한 없는 사업부문')
    return
  }
  // 제안자는 자기 작성 권한이 있는 부문으로만 범위를 바꾼다
  const added = after.filter((d) => !before.includes(d))
  if (added.length === 0) return
  const allowed = authorize(actor, 'artifact.write', {
    type: 'ADR',
    architectArea: null,
    divisionCodes: added,
    authorId: actor.userId,
    ownerId: actor.userId,
    participantIds: [],
    approved: false,
  })
  if (!allowed) throw new DomainError('forbidden', '권한 없는 사업부문')
}

/** 일괄 미리보기에서 단건 생성의 영역 판정과 커널의 부문 인가를 함께 확인한다. */
export function adrCreationIsProposal(
  actor: Subject,
  area: ArchitectArea,
  divisions: readonly DivisionCode[],
): boolean {
  const architect = checkCreator(actor, area, divisions)
  if (
    !architect &&
    !authorize(actor, 'artifact.write', {
      type: 'ADR',
      architectArea: null,
      divisionCodes: [...divisions],
      authorId: actor.userId,
      ownerId: actor.userId,
      participantIds: [],
      approved: false,
    })
  )
    throw new DomainError('forbidden', '권한 없는 사업부문')
  return !architect
}
