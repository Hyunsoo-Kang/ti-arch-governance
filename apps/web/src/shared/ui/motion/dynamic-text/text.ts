export interface Greeting {
  text: string
  /** BCP 47 language tag, so screen readers pronounce each word correctly. */
  lang?: string
}

export type DynamicTextMode = 'morph' | 'decode' | 'cycle'

/** 높이를 잡는 보이지 않는 글자(번역 대상 아님) */
export const ZERO_WIDTH_SPACE = '\u200b'

const MORPH_WORDS = ['Create', 'Iterate', 'Repeat', 'Ship']
const DECODE_WORDS = ['Hello, world', 'Build 4096 ready', 'All systems go']
const GREETINGS: Greeting[] = [
  { text: 'Hello', lang: 'en' },
  { text: 'こんにちは', lang: 'ja' },
  { text: 'Bonjour', lang: 'fr' },
  { text: 'Hola', lang: 'es' },
  { text: '안녕하세요', lang: 'ko' },
  { text: 'Ciao', lang: 'it' },
  { text: 'Hallo', lang: 'de' },
  { text: 'Hello', lang: 'en' },
]

export const DEFAULT_WORDS: Record<DynamicTextMode, (string | Greeting)[]> = {
  morph: MORPH_WORDS,
  decode: DECODE_WORDS,
  cycle: GREETINGS,
}
export const DEFAULT_INTERVAL: Record<DynamicTextMode, number> = {
  morph: 2200,
  decode: 2800,
  cycle: 900,
}

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

/** Splits into user-perceived characters, so emoji and Hangul stay whole. */
export function splitGraphemes(value: string): string[] {
  return segmenter ? Array.from(segmenter.segment(value), (s) => s.segment) : Array.from(value)
}

export const isDigit = (char: string) => char >= '0' && char <= '9'
export const isBlank = (char: string) => char.trim() === ''

export function toGreeting(word: string | Greeting): Greeting {
  return typeof word === 'string' ? { text: word } : word
}

/** How long word `index` of `count` holds before the next one. */
export function holdFor(mode: DynamicTextMode, index: number, count: number, interval: number) {
  if (mode !== 'cycle') {
    return interval
  }
  if (index === 0) {
    return interval
  }
  if (index === count - 1) {
    return interval * 2
  }
  // The middle words accelerate, like someone getting into the rhythm.
  return Math.max(90, interval * 0.36 * 0.8 ** (index - 1))
}
