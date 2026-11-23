import { DomainError } from '../../../shared/errors/domain-error.js'

/** 기술 간 관계 종류(data-model TechnologyRelation.kind) */
export const RELATION_KINDS = ['runs_on', 'provided_by', 'implements', 'succeeds'] as const
export type RelationKind = (typeof RELATION_KINDS)[number]
export const VERSION_NOTE_MAX = 100

export interface RelationEdge {
  fromId: string
  toId: string
  kind: RelationKind
}

function invalid(message: string): DomainError {
  return new DomainError('technology-relation-invalid', message)
}

/** 관계 추가 규칙(FR-034): 자기 자신·같은 종류 중복·같은 종류 안의 순환을 막는다. */
export function checkRelation(edge: RelationEdge, existing: readonly RelationEdge[]): void {
  if (edge.fromId === edge.toId) throw invalid('기술 자신과는 관계를 둘 수 없습니다')
  const same = existing.filter((e) => e.kind === edge.kind)
  if (same.some((e) => e.fromId === edge.fromId && e.toId === edge.toId))
    throw invalid('이미 있는 관계입니다')
  // toId에서 출발해 fromId로 돌아오는 경로가 있으면 순환
  const next = new Map<string, string[]>()
  for (const e of same) next.set(e.fromId, [...(next.get(e.fromId) ?? []), e.toId])
  const stack = [edge.toId]
  const seen = new Set<string>()
  while (stack.length > 0) {
    const id = stack.pop() as string
    if (id === edge.fromId) throw invalid('관계가 순환합니다')
    if (seen.has(id)) continue
    seen.add(id)
    stack.push(...(next.get(id) ?? []))
  }
}

export function normalizeVersionNote(note: string | null | undefined): string | null {
  const trimmed = (note ?? '').trim().replace(/\s+/g, ' ')
  if (!trimmed) return null
  if (trimmed.length > VERSION_NOTE_MAX)
    throw new DomainError('validation', '버전 조건 길이 오류', {
      errors: [{ field: 'versionNote', message: `버전 조건은 ${VERSION_NOTE_MAX}자 이하입니다` }],
    })
  return trimmed
}

/**
 * 병합(from → into) 후 관계 목록: from을 into로 바꾸고 자기 관계·중복을 버린다(FR-034).
 * 반환값은 남길 관계의 id와 바뀐 끝점, 지울 관계 id다.
 */
export function remapOnMerge(
  relations: readonly (RelationEdge & { id: string })[],
  fromId: string,
  intoId: string,
): { update: { id: string; fromId: string; toId: string }[]; remove: string[] } {
  const swap = (id: string) => (id === fromId ? intoId : id)
  const keys = new Set(
    relations
      .filter((r) => r.fromId !== fromId && r.toId !== fromId)
      .map((r) => `${r.fromId}>${r.toId}>${r.kind}`),
  )
  const update: { id: string; fromId: string; toId: string }[] = []
  const remove: string[] = []
  for (const r of relations) {
    if (r.fromId !== fromId && r.toId !== fromId) continue
    const next = { id: r.id, fromId: swap(r.fromId), toId: swap(r.toId) }
    const key = `${next.fromId}>${next.toId}>${r.kind}`
    if (next.fromId === next.toId || keys.has(key)) remove.push(r.id)
    else {
      keys.add(key)
      update.push(next)
    }
  }
  return { update, remove }
}
