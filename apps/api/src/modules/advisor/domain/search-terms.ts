/** 근거 검색의 낱말 나누기·넓히기·점수(070). AI 없이 규칙으로만 정한다 */

const WORD_MIN = 2
const WORDS_MAX = 6
/** 제목은 문서가 무엇에 관한 것인지 말하고, 다른 곳은 지나가며 언급했을 수 있다 */
const TITLE_SCORE = 3
const TEXT_SCORE = 1
/** "JS"가 "JSON"에 맞는 것처럼, 별칭으로 더한 아주 짧은 영문 이름은 엉뚱한 글에 맞는다 */
const NOISY_ALIAS = /^[\x21-\x7e]{1,2}$/

/** 검색어의 앞 6개 낱말. 두 글자 이상만, 대소문자만 다른 것은 하나로 */
export function splitWords(query: string): string[] {
  const words = new Map<string, string>()
  for (const word of query.split(/\s+/))
    if (word.length >= WORD_MIN && !words.has(word.toLowerCase())) words.set(word.toLowerCase(), word)
  return [...words.values()].slice(0, WORDS_MAX)
}

/**
 * 낱말마다 같이 찾을 이름들. 넓힌 이름이 여러 개 맞아도 낱말 하나로 센다.
 * 앞 낱말의 이름에 이미 든 낱말("K8s Kubernetes")은 다시 세지 않는다.
 */
export function expandWords(
  words: readonly string[],
  aliases: readonly ReadonlyMap<string, readonly string[]>[],
): string[][] {
  const terms: string[][] = []
  const covered = new Set<string>()
  for (const word of words) {
    if (covered.has(word.toLowerCase())) continue
    const added = aliases.flatMap((a) => a.get(word) ?? []).filter((name) => !NOISY_ALIAS.test(name))
    const names = [...new Map([word, ...added].map((name) => [name.toLowerCase(), name])).values()]
    for (const name of names) covered.add(name.toLowerCase())
    terms.push(names)
  }
  return terms
}

/** 맞은 낱말의 점수 합. 한 낱말이 제목과 본문에 다 맞으면 제목 점수만 */
export function relevance(hits: readonly { title: boolean; text: boolean }[]): number {
  return hits.reduce((sum, h) => sum + (h.title ? TITLE_SCORE : h.text ? TEXT_SCORE : 0), 0)
}
