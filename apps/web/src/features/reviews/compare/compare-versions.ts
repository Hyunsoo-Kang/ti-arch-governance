import type { Schemas } from '@tig/api-client'

export function pickVersions(
  numbers: number[],
  query: Record<string, string | string[] | undefined>,
): { a: number; b: number } {
  const pick = (key: string, fallback: number) => {
    const n = Number(query[key])
    return numbers.includes(n) ? n : fallback
  }
  const b = pick('b', numbers.at(-1) ?? 1)
  const a = pick('a', numbers.filter((n) => n < b).at(-1) ?? b)
  return { a, b }
}

export function isUnchanged(diff: Schemas['ReviewCompareDto']): boolean {
  return (
    diff.title.before === diff.title.after &&
    diff.summary.before === diff.summary.after &&
    diff.answers.length === 0 &&
    diff.grounds.added.length + diff.grounds.removed.length === 0 &&
    diff.technologies.added.length + diff.technologies.removed.length === 0
  )
}
