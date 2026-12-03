import { type BaselineItem, isBaselineKey, keyNo } from './cmp-body.js'
import { type GroundRef, parseGroundCitation, type TemplateItem } from './templates.js'

/** 항목의 근거: 기준선 대조 항목(B-n)은 그 인용, 평가표 항목(K-n)은 평가표 항목 근거 */
export function itemGroundsOf(
  key: string,
  baselineOf: ReadonlyMap<string, BaselineItem>,
  templateItemOf: ReadonlyMap<number, TemplateItem>,
): GroundRef[] {
  if (!isBaselineKey(key)) return templateItemOf.get(keyNo(key))?.grounds ?? []
  const baseline = baselineOf.get(key)
  const ground = baseline ? parseGroundCitation(baseline.citation) : null
  return ground ? [ground] : []
}
