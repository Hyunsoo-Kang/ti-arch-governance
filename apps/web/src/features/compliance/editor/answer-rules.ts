import {
  addMonths,
  EVIDENCE_CITATIONS_MAX as CITATIONS_MAX,
  EVIDENCE_LINKS_MAX as LINKS_MAX,
  isEvidenceUrl,
  judgmentDiffers as differs,
  REASON_MAX as NOTE_MAX,
  REASON_MIN as JUDGMENT_NOTE_MIN,
} from '@tig/rules'
import type { Schemas } from '@tig/api-client'
import { parseCitation } from '@/shared/lib/artifact-code'

export type Item = Schemas['AssessmentItemDto']
export type CitationView = Schemas['CitationViewDto']
type CitationRef = Schemas['CitationRefDto']
export type SelfAnswer = NonNullable<Schemas['SelfCheckViewDto']['answer']>
export type JudgmentValue = NonNullable<Schemas['JudgmentViewDto']['value']>
export type LinkItem = Schemas['CmpLinkDto']

/** 증빙 주소 모양은 @tig/rules 한 곳(서버 검증과 같음) */
export const isUrl = (url: string) => isEvidenceUrl(url.trim())

export function citationRefOf(c: Pick<CitationView, 'code' | 'versionNo' | 'target' | 'no'>): CitationRef {
  return {
    code: c.code,
    versionNo: c.versionNo,
    target: c.target,
    ...(c.target !== 'version' && c.no !== undefined ? { no: c.no } : {}),
  }
}

export function parseVersionCitation(text: string): CitationRef | null {
  const parsed = parseCitation(text)
  if (!parsed || parsed.itemNo !== null || parsed.rest) return null
  return { code: parsed.code, versionNo: parsed.versionNo, target: 'version' }
}

export const cleanLinks = (links: LinkItem[]) =>
  links
    .filter((l) => isUrl(l.url))
    .map((l) => ({ name: l.name.trim() || l.url.trim().slice(0, 80), url: l.url.trim() }))

/** 자가 점검·판정 차이(differs)와 월말 보정(addMonths)은 서버와 함께 @tig/rules 한 곳 */
export { addMonths, differs, NOTE_MAX, JUDGMENT_NOTE_MIN, LINKS_MAX, CITATIONS_MAX }
