import { DomainError } from '../../../shared/errors/domain-error.js'

const GAP_MIN = 1e-9

export interface Ranked {
  id: string
  rank: number
}

export function firstRank(max: number | null): number {
  return (max ?? 0) + 1
}

function between(prev: number | null, next: number | null): number {
  if (prev === null && next === null) return 1
  if (prev === null) return (next as number) - 1
  if (next === null) return prev + 1
  return (prev + next) / 2
}

export function placeAfter(
  list: readonly Ranked[],
  id: string,
  afterId: string | null,
): { rank: number; renumbered: Map<string, number> | null } {
  const others = list.filter((r) => r.id !== id).sort((a, b) => a.rank - b.rank)
  const index = afterId === null ? -1 : others.findIndex((r) => r.id === afterId)
  if (afterId !== null && index < 0)
    throw new DomainError('validation', '같은 영역의 카탈로그 원칙 뒤로만 옮길 수 있음')
  const prev = index >= 0 ? (others[index]?.rank ?? null) : null
  const next = others[index + 1]?.rank ?? null
  if (prev === null || next === null || next - prev >= GAP_MIN * 2)
    return { rank: between(prev, next), renumbered: null }
  const renumbered = new Map<string, number>()
  others.forEach((r, i) => renumbered.set(r.id, i * 2 + 1))
  return { rank: (index + 1) * 2, renumbered }
}
