import type { ArchitectArea, ArtifactType } from '../../../shared/authz/index.js'

const AREA_TYPES: ReadonlySet<ArtifactType> = new Set<ArtifactType>(['PRN', 'BSL'])
const CODE = /^(PRN|BSL|ADR|REV|CMP)(?:-(AA|TA|DA))?-(\d{4,})$/
const CITATION = /^([A-Z]{3}(?:-[A-Z]{2})?-\d{4,})@v([1-9]\d*)$/

export interface ArtifactCode {
  type: ArtifactType
  area: ArchitectArea | null
  seq: number
}

export interface Citation {
  code: string
  versionNo: number
}

export function requiresArea(type: ArtifactType): boolean {
  return AREA_TYPES.has(type)
}

export function formatCode(type: ArtifactType, area: ArchitectArea | null, seq: number): string {
  if (requiresArea(type) !== (area !== null)) throw new Error(`${type}의 영역 지정이 잘못되었다`)
  if (!Number.isInteger(seq) || seq < 1) throw new Error('일련번호는 1 이상의 정수')
  return [type, area, String(seq).padStart(4, '0')].filter(Boolean).join('-')
}

export function parseCode(code: string): ArtifactCode | null {
  const match = CODE.exec(code)
  if (!match) return null
  const [, type, area, digits] = match as unknown as [string, ArtifactType, ArchitectArea | undefined, string]
  if (requiresArea(type) !== (area !== undefined)) return null
  if (digits.length > 4 && digits.startsWith('0')) return null
  const seq = Number(digits)
  if (seq < 1) return null
  return { type, area: area ?? null, seq }
}

export function formatCitation(code: string, versionNo: number): string {
  return `${code}@v${versionNo}`
}

export function parseCitation(value: string): Citation | null {
  const match = CITATION.exec(value)
  if (!match?.[1] || !match[2] || !parseCode(match[1])) return null
  return { code: match[1], versionNo: Number(match[2]) }
}

/** 산출물 안의 항목 키 종류: 기준선 항목 `#n`, 리뷰 체크리스트 `C-n`·지적 `F-n`, 평가 항목 `K-n`·기준선 대조 `B-n`·시정 조치 `A-n` */
export type ItemKind = '#' | 'C' | 'F' | 'K' | 'B' | 'A'

const ITEM_KINDS: Record<ArtifactType, readonly ItemKind[]> = {
  PRN: [],
  BSL: ['#'],
  ADR: [],
  REV: ['C', 'F'],
  CMP: ['K', 'B', 'A'],
}

const ITEM_CITATION = /^(\S+@v[1-9]\d*)(?: (?:#([1-9]\d*)|([CFKBA])-([1-9]\d*)))?$/

export interface ItemCitation extends Citation {
  item: { kind: ItemKind; no: number } | null
}

/** `CODE@vN`에 선택 항목 키를 붙인 인용(007 research R5). 산출물 종류에 없는 항목 키는 거부한다 */
export function parseItemCitation(value: string): ItemCitation | null {
  const match = ITEM_CITATION.exec(value.trim())
  if (!match?.[1]) return null
  const base = parseCitation(match[1])
  if (!base) return null
  const kind: ItemKind | null = match[2] ? '#' : ((match[3] as ItemKind | undefined) ?? null)
  if (!kind) return { ...base, item: null }
  const type = parseCode(base.code)?.type
  if (!type || !ITEM_KINDS[type].includes(kind)) return null
  return { ...base, item: { kind, no: Number(match[2] ?? match[4]) } }
}

export function formatItemCitation(citation: ItemCitation): string {
  const base = formatCitation(citation.code, citation.versionNo)
  if (!citation.item) return base
  return citation.item.kind === '#'
    ? `${base} #${citation.item.no}`
    : `${base} ${citation.item.kind}-${citation.item.no}`
}
