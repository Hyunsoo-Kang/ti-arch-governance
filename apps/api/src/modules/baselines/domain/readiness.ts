import { type BaselineBody, type BaselineItem, type Level, RETIRING_LEVELS } from './baseline-body.js'
import { effectiveItems, overlappingItems, overrideConflicts } from './effective-items.js'

export const PROBLEM_TYPES = [
  'relation-conflict',
  'incomplete',
  'grounds-scope',
  'item-overlap',
  'sunset-date',
  'override-overlap',
  'missing-replacement',
] as const
export type ProblemType = (typeof PROBLEM_TYPES)[number]

/** 사전 검사가 보는 기술 관계(동작 기반·제공만 의존으로 본다) */
export interface DependencyEdge {
  fromId: string
  toId: string
  kind: 'runs_on' | 'provided_by' | 'implements' | 'succeeds'
  versionNote: string | null
}

const USING: readonly Level[] = ['standard', 'allowed', 'assess']
const KIND_LABEL = { runs_on: '동작 기반', provided_by: '제공' } as const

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
  /** 기술 간 관계(없으면 관계 검사 생략) */
  relations?: readonly DependencyEdge[]
  /** 기술 이름(관계 경고 문구용) */
  nameOf?: (technologyId: string) => string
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

  const conflict = relationConflicts(input)
  if (conflict) problems.push(conflict)
  return problems
}

/**
 * 관계 경고(FR-035): 유효 항목 중 쓰는 기술 A(표준·허용·검토 중)의 동작 기반·제공 대상 B가 같은 기준선에 있고,
 * B의 항목이 모두 금지·퇴출 예정이면 경고한다. B가 아예 없으면 편집기 제안으로만 다룬다.
 */
function relationConflicts(input: ReadinessInput): ReadinessProblem | null {
  const edges = (input.relations ?? []).filter((e) => e.kind === 'runs_on' || e.kind === 'provided_by')
  if (edges.length === 0) return null
  const name = input.nameOf ?? ((id: string) => id)
  const effective = effectiveItems(input.baseItems, input.body.items, input.resolve)
  const byTech = new Map<string, { item: BaselineItem; own: boolean }[]>()
  for (const e of effective) {
    const id = input.resolve(e.item.technologyId)
    byTech.set(id, [...(byTech.get(id) ?? []), { item: e.item, own: e.origin !== 'inherited' }])
  }
  const messages: string[] = []
  const nos = new Set<number>()
  for (const [techId, entries] of byTech) {
    const using = entries.filter((e) => USING.includes(e.item.level))
    if (using.length === 0) continue
    for (const edge of edges) {
      if (input.resolve(edge.fromId) !== techId) continue
      const targetId = input.resolve(edge.toId)
      const targets = byTech.get(targetId) ?? []
      if (targets.length === 0 || !targets.every((t) => RETIRING_LEVELS.includes(t.item.level))) continue
      for (const e of [...using, ...targets]) if (e.own) nos.add(e.item.no)
      const note = edge.versionNote ? ` (조건: ${edge.versionNote})` : ''
      messages.push(
        `${name(techId)}의 ${KIND_LABEL[edge.kind as keyof typeof KIND_LABEL]} ${name(targetId)}${note}`,
      )
    }
  }
  if (messages.length === 0) return null
  return {
    type: 'relation-conflict',
    message: `쓰는 기술이 기대는 기술의 항목이 모두 금지·퇴출 예정입니다: ${messages.join(', ')}`,
    itemNos: [...nos].sort((a, b) => a - b),
    blocking: false,
  }
}
