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
