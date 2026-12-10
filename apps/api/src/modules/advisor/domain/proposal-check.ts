import type { FindingKind, StoredFinding, StoredMatrixRow } from './proposal.js'

/** 054 점검: 시스템이 계산하는 지적(기준선 어긋남·미대응)과 지적 합치기 */

export interface SectionTechJudgment {
  sectionKey: string
  name: string
  verdict: string
  /** 기준선 항목 인용(`BSL-…@vN #n`) */
  item: string | null
  versionLabel: string | null
}

const RETIRED = new Set(['forbidden', 'sunset_overdue', 'sunset'])
const VERDICT_LABEL: Record<string, string> = {
  forbidden: '금지',
  sunset_overdue: '퇴출 기한 지남',
  sunset: '퇴출 예정',
}

/** 금지·퇴출 기술을 제안한 장. 승인 ADR 예외가 그 항목을 덮으면 지적은 남기되 예외 ADR을 붙인다 */
export function baselineFindings(
  judgments: readonly SectionTechJudgment[],
  exceptions: ReadonlyMap<string, string>,
): Omit<StoredFinding, 'key'>[] {
  const out: Omit<StoredFinding, 'key'>[] = []
  const seen = new Set<string>()
  for (const j of judgments) {
    if (!RETIRED.has(j.verdict) || !j.item) continue
    const dedupe = `${j.sectionKey}|${j.item}`
    if (seen.has(dedupe)) continue
    seen.add(dedupe)
    const exceptionAdr = exceptions.get(j.item) ?? null
    out.push({
      kind: 'baseline_conflict',
      sectionKey: j.sectionKey,
      quote: j.name,
      message: exceptionAdr
        ? `${j.name}은(는) 기준선 ${VERDICT_LABEL[j.verdict] ?? j.verdict}이지만 승인된 예외 ${exceptionAdr.replace(/@v\d+/, '')} 범위다. 예외 범위를 벗어나지 않는지 확인한다`
        : `${j.name}${j.versionLabel ? ` ${j.versionLabel}` : ''}은(는) 기준선 ${VERDICT_LABEL[j.verdict] ?? j.verdict} 기술이다. 대체 기술로 바꾸거나 예외 ADR이 필요하다`,
      citation: j.item,
      exceptionAdr,
    })
  }
  return out
}

/** 미대응 기술 요구사항을 한 건으로 묶는다(행마다의 사정은 추적표에 있다) */
export function uncoveredFindings(matrix: readonly StoredMatrixRow[]): Omit<StoredFinding, 'key'>[] {
  const unmet = matrix.filter((r) => r.status === 'unmet')
  if (unmet.length === 0) return []
  const ids = unmet.map((r) => r.requirementId).join(', ')
  const message = `미대응 요구사항 ${unmet.length}건: ${ids}`
  return [
    {
      kind: 'uncovered',
      sectionKey: null,
      quote: null,
      message: message.length > 400 ? `${message.slice(0, 399)}…` : message,
      citation: null,
    },
  ]
}

const ORDER: readonly FindingKind[] = [
  'baseline_conflict',
  'principle_conflict',
  'adr_conflict',
  'solution_conflict',
  'uncovered',
  'unsupported_fact',
]

/** 종류 순으로 늘어놓고 F-1, F-2… 키를 붙인다 */
export function numberFindings(findings: readonly Omit<StoredFinding, 'key'>[]): StoredFinding[] {
  return [...findings]
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    .map((f, i) => ({ ...f, key: `F-${i + 1}` }))
}

/**
 * 장 하나를 다시 쓴 뒤 지적 갱신: 그 장의 지적(모델·기준선)은 새것으로, 다른 장의 것은 그대로,
 * 미대응은 추적표 전체로 다시 계산한다.
 */
export function replaceSectionFindings(
  previous: readonly StoredFinding[],
  sectionKey: string,
  fresh: readonly Omit<StoredFinding, 'key'>[],
  uncovered: readonly Omit<StoredFinding, 'key'>[],
): StoredFinding[] {
  const kept = previous
    .filter((f) => f.kind !== 'uncovered' && f.sectionKey !== sectionKey)
    .map(({ key: _k, ...f }) => f)
  return numberFindings([...kept, ...fresh, ...uncovered])
}
