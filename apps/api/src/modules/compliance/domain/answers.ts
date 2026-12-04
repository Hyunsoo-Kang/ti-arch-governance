import { REASON_MIN as JUDGMENT_NOTE_MIN } from '@tig/rules'
import type { TemplateItem } from './templates.js'
import { type ItemRow, type Judgment, type SelfAnswer, isBaselineKey, keyNo } from './cmp-body.js'
import { expiryProblem } from './exception.js'

/** 판정 의견 최소 길이(미준수·예외·해당 없음, FR-013) */

export interface ItemRule {
  required: boolean
  evidenceRequired: boolean
}

export interface ItemIssue {
  key: string
  field: string
  message: string
}

/** 항목 규칙: K-n은 고정된 평가표 버전 항목, B-n은 항상 필수(증빙 불필요) */
export function rulesOf(items: readonly TemplateItem[]): (key: string) => ItemRule {
  const byNo = new Map(items.map((i) => [i.no, i]))
  return (key) => {
    if (isBaselineKey(key)) return { required: true, evidenceRequired: false }
    const item = byNo.get(keyNo(key))
    return { required: item?.required ?? false, evidenceRequired: item?.evidenceRequired ?? false }
  }
}

/**
 * 자가 점검 응답 규칙(FR-010): 미충족·해당 없음은 설명 필수, 증빙 필요 항목을 충족으로 답하면 링크·인용 1개 이상.
 * 미응답은 저장할 수 있다(제출 때 필수 미응답을 막는다).
 */
export function selfIssues(items: readonly ItemRow[], rule: (key: string) => ItemRule): ItemIssue[] {
  const issues: ItemIssue[] = []
  for (const item of items) {
    const { answer, note, links, citations } = item.self
    if ((answer === 'unmet' || answer === 'na') && note.trim().length === 0)
      issues.push({
        key: item.key,
        field: 'note',
        message: `${item.key}: 미충족·해당 없음은 설명을 적어 주세요`,
      })
    if (answer === 'met' && rule(item.key).evidenceRequired && links.length + citations.length === 0)
      issues.push({
        key: item.key,
        field: 'links',
        message: `${item.key}: 증빙 링크나 인용을 하나 이상 넣어 주세요`,
      })
  }
  return issues
}

/** 제출을 막는 필수 미응답(FR-011) */
export function unansweredRequired(items: readonly ItemRow[], rule: (key: string) => ItemRule): string[] {
  return items.filter((i) => rule(i.key).required && i.self.answer === null).map((i) => i.key)
}

export interface SubmitProblem {
  code: 'required-unanswered' | 'answer-invalid'
  message: string
  itemKeys: string[]
}

/** 자가 점검 제출 전 검사(FR-011): 필수 미응답과 응답 규칙 위반 */
export function selfSubmitProblems(
  items: readonly ItemRow[],
  rule: (key: string) => ItemRule,
): SubmitProblem[] {
  const problems: SubmitProblem[] = []
  const unanswered = unansweredRequired(items, rule)
  if (unanswered.length > 0)
    problems.push({ code: 'required-unanswered', message: '필수 항목에 응답해 주세요', itemKeys: unanswered })
  const issues = selfIssues(items, rule)
  if (issues.length > 0)
    problems.push({
      code: 'answer-invalid',
      message: issues[0]?.message ?? '',
      itemKeys: issues.map((i) => i.key),
    })
  return problems
}

/**
 * 판정 규칙(FR-013·FR-023): 미준수·예외 승인·해당 없음은 의견 10자 이상, 예외 승인은 ADR 인용 또는 자체 예외,
 * 자체 예외 만료일은 기준일 + 12개월 이내.
 */
export function judgmentIssues(items: readonly ItemRow[], today: string): ItemIssue[] {
  const issues: ItemIssue[] = []
  for (const item of items) {
    const { value, note } = item.judgment
    if (value && value !== 'compliant' && note.trim().length < JUDGMENT_NOTE_MIN)
      issues.push({
        key: item.key,
        field: 'note',
        message: `${item.key}: 미준수·예외 승인·해당 없음 판정은 의견을 ${JUDGMENT_NOTE_MIN}자 이상 적어 주세요`,
      })
    if (value === 'exception') {
      if (!item.exception)
        issues.push({
          key: item.key,
          field: 'exception',
          message: `${item.key}: 예외 승인은 ADR을 인용하거나 자체 예외 사유·만료일을 적어 주세요`,
        })
      else if (item.exception.kind === 'own') {
        const problem = expiryProblem(item.exception.expiresOn, today)
        if (problem)
          issues.push({ key: item.key, field: 'exception.expiresOn', message: `${item.key}: ${problem}` })
      }
    }
  }
  return issues
}

/** 판정이 예외 승인이 아니면 예외 입력은 버린다(같은 항목에서 판정을 바꿨을 때) */
export function normalizeExceptions(items: readonly ItemRow[]): ItemRow[] {
  return items.map((i) => (i.judgment.value === 'exception' || !i.exception ? i : { ...i, exception: null }))
}

const EXPECTED: Record<SelfAnswer, readonly Judgment[]> = {
  met: ['compliant'],
  unmet: ['noncompliant', 'exception'],
  na: ['na'],
}

/** 자가 점검과 판정이 다른지(FR-015): 둘 다 있고 기대 판정과 다를 때 */
export function differs(answer: SelfAnswer | null, value: Judgment | null): boolean {
  return answer !== null && value !== null && !EXPECTED[answer].includes(value)
}

export function differingKeys(items: readonly ItemRow[]): string[] {
  return items.filter((i) => differs(i.self.answer, i.judgment.value)).map((i) => i.key)
}

export { JUDGMENT_NOTE_MIN }
