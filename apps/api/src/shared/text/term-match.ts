/** 같은 뜻으로 찾는 이름들(검색 낱말 하나와 그 별칭) */
export type TermNames = readonly string[]

/** 낱말 하나가 문서 어디에 맞았는가. 코드에 맞으면 제목에 맞은 것으로 본다 */
export interface TermHit {
  title: boolean
  text: boolean
}

/** LIKE 패턴에서 특수한 글자를 글자 그대로 찾게 한다 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`)
}

const contains = (text: string, names: TermNames) => {
  const lower = text.toLowerCase()
  return names.some((n) => lower.includes(n.toLowerCase()))
}

export interface MatchSource {
  code: string
  title: string
  /** 제목 밖에서 누구나 볼 수 있는 이름(시스템·회차) */
  names: readonly string[]
  /** 본문을 볼 수 있는 사람에게만 넘기는 항목 글. key는 인용에 쓰는 항목 번호 */
  parts: readonly { key: string; text: string }[]
}

/** 낱말마다 맞은 곳을 가린다. 하나도 안 맞으면 null */
export function matchTerms(
  terms: readonly TermNames[],
  source: MatchSource,
): { hits: TermHit[]; matchedIn: string[] } | null {
  const hits = terms.map((names) => ({
    title: contains(source.title, names) || names.some((n) => source.code.startsWith(n.toUpperCase())),
    text: contains([...source.names, ...source.parts.map((p) => p.text)].join('\n'), names),
  }))
  if (!hits.some((h) => h.title || h.text)) return null
  const all = terms.flat()
  return { hits, matchedIn: source.parts.filter((p) => contains(p.text, all)).map((p) => p.key) }
}
