import {
  EVIDENCE_CITATIONS_MAX as CITATIONS_MAX,
  EVIDENCE_LINKS_MAX as LINKS_MAX,
  isEvidenceUrl,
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

/** 미준수·예외 승인·해당 없음 판정 의견 최소 길이 */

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

/** 서버 answers.differs와 같은 규칙 */
const EXPECTED: Record<SelfAnswer, readonly JudgmentValue[]> = {
  met: ['compliant'],
  unmet: ['noncompliant', 'exception'],
  na: ['na'],
}
export function differs(answer: SelfAnswer | null, value: JudgmentValue | null): boolean {
  return answer !== null && value !== null && !EXPECTED[answer].includes(value)
}

/** 월말 보정, 서버 exception.addMonths와 같다 */
export function addMonths(date: string, months: number): string {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

export const cleanLinks = (links: LinkItem[]) =>
  links
    .filter((l) => isUrl(l.url))
    .map((l) => ({ name: l.name.trim() || l.url.trim().slice(0, 80), url: l.url.trim() }))

export { NOTE_MAX, JUDGMENT_NOTE_MIN, LINKS_MAX, CITATIONS_MAX }
