import type { ChecklistItem } from './templates.js'
import type { RevBody } from './rev-body.js'

export interface ReadinessItem {
  code: string
  message: string
  itemNos?: number[]
}

export interface ReadinessInput {
  body: RevBody
  items: readonly ChecklistItem[]
  groundsCount: number
  retiredGrounds: readonly string[]
  pendingGates: readonly string[]
}

/**
 * 결재 요청 전 사전 검사(FR-012·FR-014·FR-019a). problems는 막고 warnings는 알리기만 한다.
 * 자동 저장 중 입력은 막지 않고, 규칙 위반은 여기서 모아 보인다.
 */
export function reviewReadiness(input: ReadinessInput): {
  problems: ReadinessItem[]
  warnings: ReadinessItem[]
} {
  const { body, items } = input
  const answerOf = new Map(body.answers.map((a) => [a.itemNo, a]))
  const nos = (pick: (item: ChecklistItem) => boolean) => items.filter(pick).map((i) => i.no)
  const unanswered = nos((i) => i.required && !answerOf.get(i.no)?.answer)
  const noteMissing = nos((i) => {
    const a = answerOf.get(i.no)
    return (a?.answer === 'unmet' || a?.answer === 'na') && a.note.trim() === ''
  })
  const evidenceMissing = nos((i) => {
    const a = answerOf.get(i.no)
    return i.evidenceRequired && a?.answer === 'met' && a.evidence.length === 0
  })
  const unmet = nos((i) => answerOf.get(i.no)?.answer === 'unmet')

  const problems: ReadinessItem[] = []
  if (body.summary.trim() === '') problems.push({ code: 'summary-empty', message: '설계 요약을 적어 주세요' })
  if (unanswered.length > 0)
    problems.push({ code: 'required-unanswered', message: '필수 항목에 응답해 주세요', itemNos: unanswered })
  if (noteMissing.length > 0)
    problems.push({
      code: 'note-missing',
      message: '미충족·해당 없음은 설명이 필요합니다',
      itemNos: noteMissing,
    })
  if (evidenceMissing.length > 0)
    problems.push({
      code: 'evidence-missing',
      message: '증빙이 필요한 항목에 링크를 붙여 주세요',
      itemNos: evidenceMissing,
    })
  if (input.pendingGates.length > 0)
    problems.push({
      code: 'previous-gate',
      message: `앞 게이트 ${input.pendingGates.join(', ')}이(가) 아직 통과되지 않았습니다`,
    })
  if (input.retiredGrounds.length > 0)
    problems.push({
      code: 'grounds-retired',
      message: `대체·폐기된 근거가 있습니다: ${input.retiredGrounds.join(', ')}`,
    })

  const warnings: ReadinessItem[] = []
  if (input.groundsCount === 0) warnings.push({ code: 'grounds-empty', message: '근거가 없습니다' })
  if (body.technologyIds.length === 0)
    warnings.push({ code: 'technologies-empty', message: '주요 사용 기술이 없습니다' })
  if (unmet.length > 0)
    warnings.push({ code: 'unmet-answers', message: '미충족 항목이 있습니다', itemNos: unmet })
  return { problems, warnings }
}
