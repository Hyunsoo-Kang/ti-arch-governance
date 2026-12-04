import type { Schemas } from '@tig/api-client'
import { parseCitation } from '@/shared/lib/artifact-code'
import type { FindingPrefill } from './finding-form'

type Finding = Schemas['FindingDto']
export type FindingAction = Schemas['FindingTransitionDto']['action']
export type FindingGroup = 'open' | 'resolved' | 'done'

export const GROUPS: readonly FindingGroup[] = ['open', 'resolved', 'done']
export const SEVERITIES = ['high', 'medium', 'low'] as const
const SEVERITY_RANK = { high: 0, medium: 1, low: 2 } as const

export const groupOf = (f: Finding): FindingGroup =>
  f.status === 'open' ? 'open' : f.status === 'resolved' ? 'resolved' : 'done'

export const bySeverityThenNo = (a: Finding, b: Finding) =>
  SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.no - b.no

/** 서버 규칙과 같은 판단: 조치함은 담당자, 종결·다시 열기는 지적자·결재자, 수용은 결재자 */
export function actionsFor(
  f: Pick<Finding, 'status' | 'createdBy' | 'assignee'>,
  meId: string,
  isReviewer: boolean,
): FindingAction[] {
  const checker = f.createdBy.id === meId || isReviewer
  const out: FindingAction[] = []
  if (f.status === 'open' && f.assignee.id === meId) out.push('resolve')
  if (f.status === 'resolved' && checker) out.push('close', 'reopen')
  if ((f.status === 'open' || f.status === 'resolved') && isReviewer) out.push('accept')
  return out
}

/** "BSL-TA-0003@v2 #7" → 근거 인용 */
export function groundOfCitation(citation: string): FindingPrefill['grounds'][number] | null {
  const parsed = parseCitation(citation)
  if (!parsed || parsed.rest) return null
  return {
    code: parsed.code,
    versionNo: parsed.versionNo,
    ...(parsed.itemNo !== null ? { itemNo: parsed.itemNo } : {}),
    label: citation,
    title: null,
    retired: false,
  }
}
