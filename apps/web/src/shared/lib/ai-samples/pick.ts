/** 같은 씨앗이면 같은 수열 — 렌더마다 다시 골라도 화면이 흔들리지 않게(mulberry32) */
export function seeded(seed: number): () => number {
  let a = Math.floor(seed * 2 ** 32) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 목록에서 n개를 무작위로(겹치지 않게). 목록이 짧으면 있는 만큼 */
export function pickRandom<T>(items: readonly T[], n: number, random: () => number = Math.random): T[] {
  const pool = [...items]
  const out: T[] = []
  while (out.length < n && pool.length > 0) {
    const [item] = pool.splice(Math.floor(random() * pool.length), 1)
    if (item !== undefined) out.push(item)
  }
  return out
}

type Kind = 'artifact' | 'project' | 'system' | 'advice'
type ChatSlots = Record<
  'chatGeneral' | 'chatArtifact' | 'chatProject' | 'chatSystem' | 'chatAdvice',
  string[]
>

const SLOT: Record<Kind, keyof ChatSlots> = {
  artifact: 'chatArtifact',
  project: 'chatProject',
  system: 'chatSystem',
  advice: 'chatAdvice',
}

/**
 * 채팅 예시 질문 n개: 보고 있는 화면(첫 맥락 칩)의 질문 둘에 일반 질문을 채운다. 맥락이 없으면 일반 질문만.
 * AI 묶음이 비면 빈 배열 — 부르는 쪽이 고정 예시를 쓴다
 */
export function chatExamples(
  samples: ChatSlots,
  kind: Kind | undefined,
  n: number,
  random: () => number = Math.random,
): string[] {
  const here = kind ? pickRandom(samples[SLOT[kind]], 2, random) : []
  return [...here, ...pickRandom(samples.chatGeneral, n - here.length, random)]
}
