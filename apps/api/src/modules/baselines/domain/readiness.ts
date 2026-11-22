import { type BaselineBody, type BaselineItem, RETIRING_LEVELS } from './baseline-body.js'
import { overlappingItems, overrideConflicts } from './effective-items.js'

export type ProblemType =
  'incomplete' | 'grounds-scope' | 'item-overlap' | 'sunset-date' | 'override-overlap' | 'missing-replacement'

export interface ReadinessProblem {
  type: ProblemType
  message: string
  itemNos: number[]
  /** false면 경고(검토 요청을 막지 않음) */
  blocking: boolean
}

export interface ReadinessInput {
  name: string
  body: BaselineBody
  grounds: readonly { citation: string; covers: boolean }[]
  baseItems: readonly BaselineItem[] | null
  /** 오늘 날짜(KST, YYYY-MM-DD) */
  today: string
  resolve: (technologyId: string) => string
}

/** 검토 요청 사전 검사(data-model "검증 규칙 요약"). 편집 화면에도 같은 결과를 보여 준다. */
export function readiness(input: ReadinessInput): ReadinessProblem[] {
  const problems: ReadinessProblem[] = []
  const { items } = input.body
  const missing = [
    ...(input.name.trim().length === 0 ? ['이름'] : []),
    ...(input.grounds.length === 0 ? ['근거 원칙'] : []),
    ...(items.length === 0 ? ['기준 항목'] : []),
  ]
  if (missing.length > 0)
    problems.push({
      type: 'incomplete',
      message: `${missing.join('·')}을 채워 주세요`,
      itemNos: [],
      blocking: true,
    })

  const uncovered = input.grounds.filter((g) => !g.covers).map((g) => g.citation)
  if (uncovered.length > 0)
    problems.push({
      type: 'grounds-scope',
      message: `${uncovered.join(', ')}의 적용 범위가 기준선 범위를 덮지 않습니다`,
      itemNos: [],
      blocking: true,
    })

  const overlap = overlappingItems(items, input.resolve)
  if (overlap.length > 0)
    problems.push({
      type: 'item-overlap',
      message: `같은 기술의 버전 범위가 겹칩니다: ${overlap.map((n) => `#${n}`).join(', ')}`,
      itemNos: overlap,
      blocking: true,
    })

  const badSunset = items.filter((i) => i.level === 'sunset' && (!i.sunsetOn || i.sunsetOn <= input.today))
  if (badSunset.length > 0)
    problems.push({
      type: 'sunset-date',
      message: `퇴출 예정 항목에는 오늘 이후의 퇴출 기한이 필요합니다: ${badSunset.map((i) => `#${i.no}`).join(', ')}`,
      itemNos: badSunset.map((i) => i.no),
      blocking: true,
    })

  if (input.baseItems) {
    const conflicts = overrideConflicts(input.baseItems, items, input.resolve)
    if (conflicts.length > 0)
      problems.push({
        type: 'override-overlap',
        message: `기반 항목 하나를 여러 항목이 재정의합니다: ${conflicts.map((n) => `#${n}`).join(', ')}`,
        itemNos: conflicts,
        blocking: true,
      })
  }

  const noReplacement = items.filter((i) => RETIRING_LEVELS.includes(i.level) && i.replacementNo === null)
  if (noReplacement.length > 0)
    problems.push({
      type: 'missing-replacement',
      message: `퇴출 예정·금지 항목에 대체 항목이 없습니다: ${noReplacement.map((i) => `#${i.no}`).join(', ')}`,
      itemNos: noReplacement.map((i) => i.no),
      blocking: false,
    })
  return problems
}
