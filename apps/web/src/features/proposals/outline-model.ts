import type { Schemas } from '@tig/api-client'
import {
  DEFAULT_OUTLINE,
  OUTLINE_CONTENT_LIMITS,
  OUTLINE_LIMITS,
  outlineLeaves,
  outlineNumbers,
  outlinePageMark,
  splitOutlinePages,
} from '@tig/rules'

export type OutlineRow = Schemas['OutlineRowDto']
export type OutlinePrinciple = Schemas['OutlinePrincipleDto']

let seq = 0
const newId = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`

export const newRow = (level: number, title = ''): OutlineRow => ({
  id: newId(),
  level,
  title,
  gist: '',
  fromRfp: false,
  principles: [],
})

export const defaultRows = (): OutlineRow[] => DEFAULT_OUTLINE.map((r) => newRow(r.level, r.title))

/** i번째 줄과 그 아래 줄들이 끝나는 자리(다음 줄 번호) */
export function branchEnd(rows: readonly OutlineRow[], i: number): number {
  const level = rows[i]?.level ?? 0
  let end = i + 1
  while (end < rows.length && (rows[end]?.level ?? 0) > level) end++
  return end
}

/** 같은 부모 아래 앞(-1)·뒤(1) 형제의 자리. 없으면 null */
function siblingAt(rows: readonly OutlineRow[], i: number, delta: 1 | -1): number | null {
  const level = rows[i]?.level ?? 0
  if (delta === 1) {
    const next = branchEnd(rows, i)
    return rows[next]?.level === level ? next : null
  }
  for (let j = i - 1; j >= 0; j--) {
    const at = rows[j]?.level ?? 0
    if (at === level) return j
    if (at < level) return null
  }
  return null
}

export const canMove = (rows: readonly OutlineRow[], i: number, delta: 1 | -1): boolean =>
  siblingAt(rows, i, delta) !== null

/** 아래 줄까지 함께 형제와 자리를 바꾼다 */
export function moveRow(rows: OutlineRow[], i: number, delta: 1 | -1): OutlineRow[] {
  const other = siblingAt(rows, i, delta)
  if (other === null) return rows
  const first = Math.min(i, other)
  const second = Math.max(i, other)
  const end = branchEnd(rows, second)
  return [
    ...rows.slice(0, first),
    ...rows.slice(second, end),
    ...rows.slice(first, second),
    ...rows.slice(end),
  ]
}

export function canIndent(rows: readonly OutlineRow[], i: number): boolean {
  const row = rows[i]
  const before = rows[i - 1]
  if (!row || !before || row.level > before.level) return false
  return rows.slice(i, branchEnd(rows, i)).every((r) => r.level < OUTLINE_LIMITS.levels)
}

export const canOutdent = (rows: readonly OutlineRow[], i: number): boolean => (rows[i]?.level ?? 1) > 1

/** 단계를 한 칸 내리거나(1) 올린다(-1). 아래 줄도 같이 움직인다 */
export function shiftRow(rows: OutlineRow[], i: number, delta: 1 | -1): OutlineRow[] {
  if (delta === 1 ? !canIndent(rows, i) : !canOutdent(rows, i)) return rows
  const end = branchEnd(rows, i)
  return rows.map((r, j) => (j >= i && j < end ? { ...r, level: r.level + delta } : r))
}

/** i번째 줄 묶음 뒤에 같은 단계로 넣는다 */
export function insertAfter(rows: OutlineRow[], i: number, row: OutlineRow): OutlineRow[] {
  const at = i < 0 ? rows.length : branchEnd(rows, i)
  return [...rows.slice(0, at), row, ...rows.slice(at)]
}

/** 아래 줄까지 지운다 */
export const removeRow = (rows: OutlineRow[], i: number): OutlineRow[] => [
  ...rows.slice(0, i),
  ...rows.slice(branchEnd(rows, i)),
]

/** RFP 목차 제목을 바꾸면 더는 RFP 목차 그대로가 아니다 */
export const renameRow = (row: OutlineRow, title: string): OutlineRow => ({
  ...row,
  title,
  fromRfp: row.fromRfp && row.title === title,
})

export const togglePrinciple = (row: OutlineRow, code: string): OutlineRow => ({
  ...row,
  principles: row.principles.includes(code)
    ? row.principles.filter((c) => c !== code)
    : row.principles.length < OUTLINE_LIMITS.principles
      ? [...row.principles, code]
      : row.principles,
})

export function unplaced(
  rows: readonly OutlineRow[],
  principles: readonly OutlinePrinciple[],
): OutlinePrinciple[] {
  const placed = new Set(rows.flatMap((r) => r.principles))
  return principles.filter((p) => !placed.has(p.code))
}

/** 짧은 표시: 요구사항 번호, 없으면 원칙 코드 */
export const shortLabel = (p: Pick<OutlinePrinciple, 'code' | 'requirementId'>): string =>
  p.requirementId ?? p.code

/** 맨 앞 `[번호]`를 뗀 이름 */
export const plainName = (p: Pick<OutlinePrinciple, 'name' | 'requirementId'>): string =>
  p.requirementId ? p.name.trim().replace(/^\[[^\]]*\]\s*/, '') : p.name

/** PowerPoint 목차 장표에 붙일 글. 단계마다 두 칸 들여 쓴다 */
export function outlineText(rows: readonly OutlineRow[]): string {
  const numbers = outlineNumbers(rows)
  return rows.map((r, i) => `${'  '.repeat(r.level - 1)}${numbers[i]} ${r.title}`.trimEnd()).join('\n')
}

export type OutlineContent = Schemas['OutlineContentDto']
export type OutlinePage = Schemas['OutlinePageDto']

export const newPage = (topic = ''): OutlinePage => ({ topic, lines: [] })

export const hasContent = (c: OutlineContent | undefined): c is OutlineContent =>
  Boolean(c && (c.catchphrase || c.pages.length > 0))

/** 내용이 아직 없는 끝 항목. 쓰는 중인 것과 제목 없는 것은 뺀다 */
export const emptyLeaves = (
  rows: readonly OutlineRow[],
  contents: ReadonlyMap<string, OutlineContent>,
): OutlineRow[] =>
  outlineLeaves(rows).filter((r) => {
    const c = contents.get(r.id)
    return r.title.trim() !== '' && c?.status !== 'running' && !hasContent(c)
  })

/** 글상자에 쓴 글을 장표 줄로. 한 줄이 한 항목이고 상한에서 자른다 */
export const linesOf = (text: string): string[] =>
  text
    .split('\n')
    .slice(0, OUTLINE_CONTENT_LIMITS.lines)
    .map((l) => l.slice(0, OUTLINE_CONTENT_LIMITS.line))

const filled = (page: OutlinePage) => page.lines.filter((l) => l.trim() !== '')
export const isLong = (page: OutlinePage): boolean => filled(page).length > OUTLINE_CONTENT_LIMITS.pageLines

/** i번째 장표를 나눈다. 넘치지 않아도 반으로 나눌 수 있다 */
export function splitPage(pages: OutlinePage[], i: number): OutlinePage[] {
  const page = pages[i]
  if (!page) return pages
  const lines = filled(page)
  if (lines.length < 2) return pages
  const half = Math.ceil(lines.length / 2)
  const parts = isLong(page)
    ? splitOutlinePages([{ topic: page.topic, lines }])
    : [
        { topic: page.topic, lines: lines.slice(0, half) },
        { topic: page.topic, lines: lines.slice(half) },
      ]
  const next = [...pages.slice(0, i), ...parts, ...pages.slice(i + 1)]
  return next.length > OUTLINE_CONTENT_LIMITS.pages ? pages : next
}

/** i번째 장표를 앞 장표에 붙인다 */
export function joinPage(pages: OutlinePage[], i: number): OutlinePage[] {
  const before = pages[i - 1]
  const page = pages[i]
  if (!before || !page) return pages
  const lines = [...filled(before), ...filled(page)]
  if (lines.length > OUTLINE_CONTENT_LIMITS.lines) return pages
  return [...pages.slice(0, i - 1), { topic: before.topic || page.topic, lines }, ...pages.slice(i + 1)]
}

/** 장표에 옮길 글: 번호·제목 (1/2), 캐치프레이즈, 소주제, 내용 */
export function contentText(
  rows: readonly OutlineRow[],
  contents: ReadonlyMap<string, OutlineContent>,
): string {
  const numbers = outlineNumbers(rows)
  return rows
    .flatMap((r, i) => {
      const c = contents.get(r.id)
      const head = `${numbers[i]} ${r.title}`
      if (!hasContent(c)) return [head]
      const pages = c.pages.length > 0 ? c.pages : [newPage()]
      return pages.map((p, n) =>
        [
          `${head}${outlinePageMark(n, pages.length)}`,
          c.catchphrase ? `“${c.catchphrase}”` : '',
          p.topic ? `[${p.topic}]` : '',
          ...filled(p).map((l) => `- ${l}`),
        ]
          .filter(Boolean)
          .join('\n'),
      )
    })
    .join('\n\n')
}

export interface Slide {
  chapter: string
  number: string
  title: string
  catchphrase: string
  page: OutlinePage
  /** 장의 첫 장표 */
  first: boolean
}

/** 쓴 장표를 목차 순서대로 한 줄로 편다 */
export function slidesOf(
  rows: readonly OutlineRow[],
  contents: ReadonlyMap<string, OutlineContent>,
): Slide[] {
  const numbers = outlineNumbers(rows)
  let chapter = ''
  let first = true
  return rows.flatMap((r, i) => {
    if (r.level === 1) {
      chapter = `${numbers[i]} ${r.title}`
      first = true
    }
    const c = contents.get(r.id)
    if (!hasContent(c)) return []
    const pages = c.pages.length > 0 ? c.pages : [newPage()]
    return pages.map((page, n) => {
      const slide = {
        chapter,
        number: numbers[i] ?? '',
        title: `${r.title}${outlinePageMark(n, pages.length)}`,
        catchphrase: c.catchphrase,
        page,
        first,
      }
      first = false
      return slide
    })
  })
}
