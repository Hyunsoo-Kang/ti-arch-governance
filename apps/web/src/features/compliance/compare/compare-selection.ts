import { routes } from '@/shared/lib/routes'
import { artifactTypeOf } from '@/shared/lib/artifact-code'

export interface CompareSelection {
  a: number
  b: number
  other: string | null
}

export function selectComparison(
  code: string,
  numbers: number[],
  one: (key: string) => string | undefined,
): CompareSelection {
  const latest = numbers.at(-1) ?? 1
  const pick = (key: string, fallback: number) => {
    const n = Number(one(key))
    return numbers.includes(n) ? n : fallback
  }
  const rawOther = one('other')
  const other = rawOther && artifactTypeOf(rawOther) === 'CMP' && rawOther !== code ? rawOther : null
  const b = pick('b', latest)
  const a = other ? pick('a', latest) : pick('a', numbers.filter((n) => n < b).at(-1) ?? b)
  return { a, b, other }
}

export function versionHref(code: string, { a, b, other }: CompareSelection, key: 'a' | 'b', n: number) {
  return other
    ? routes.compliance.compare(code, { a: n, other })
    : routes.compliance.compare(code, { a: key === 'a' ? n : a, b: key === 'b' ? n : b })
}
