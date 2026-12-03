import { LIMITS } from '../catalog.js'
import type { SurfaceDataIndex } from '../component.js'

const CITATION = /[A-Z]{3}-\S*@v\d/
const URL_LIKE = /(https?:|www\.|:\/\/|\b[a-z0-9-]+\.(com|net|org|io|kr|dev|app)\b)/i

const codePointLength = (text: string): number => Array.from(text).length

/** AI가 쓴 글(Label) 검사(FR-004). 통과하면 다듬은 글, 아니면 null */
export function checkLabel(value: unknown, techNames: readonly string[]): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  const length = codePointLength(text)
  if (length < 1 || length > LIMITS.labelChars) return null
  if (/[\r\n]/.test(text) || /\p{Nd}/u.test(text)) return null
  if (CITATION.test(text) || /[⟦⟧]/.test(text) || URL_LIKE.test(text)) return null
  const lower = text.toLowerCase()
  if (techNames.some((n) => n.length >= 2 && lower.includes(n.toLowerCase()))) return null
  return text
}

/** 이 권고 technologies의 기술 이름(Label에 쓰지 못함) */
export const technologyNames = (data: SurfaceDataIndex): string[] => [
  ...new Set(
    Object.values(data.claims).flatMap((c) =>
      c.section === 'technologies' && c.technology ? [c.technology.name.trim()] : [],
    ),
  ),
]
