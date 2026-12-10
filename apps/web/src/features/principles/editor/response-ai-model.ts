import { RESPONSE_LIMITS } from '@tig/rules'
import type { RequirementResponse } from '../body/body-model'

/** 069 AI 대응 전략 초안(서버 응답 중 편집에 쓰는 부분) */
export interface ResponseSuggestion {
  goal: string
  strategies: { title: string; detail: string }[]
  tasks: { title: string; detail: string }[]
  risks: { risk: string; mitigation: string }[]
}

export type SuggestionList = 'strategies' | 'tasks' | 'risks'
/** 고른 항목: goal 여부, 목록별 고른 행 번호 */
export interface Picked {
  goal: boolean
  strategies: number[]
  tasks: number[]
  risks: number[]
}

export const pickAll = (s: ResponseSuggestion): Picked => ({
  goal: Boolean(s.goal),
  strategies: s.strategies.map((_, i) => i),
  tasks: s.tasks.map((_, i) => i),
  risks: s.risks.map((_, i) => i),
})

export const pickedCount = (p: Picked): number =>
  (p.goal ? 1 : 0) + p.strategies.length + p.tasks.length + p.risks.length

const blank = (row: Record<string, string>) => Object.values(row).every((v) => !v.trim())

/**
 * 고른 항목을 지금 대응 전략에 넣는다. 목표는 바꾸고, 행은 뒤에 붙인다(빈 행은 버리고 상한까지).
 * 넘쳐서 못 넣은 행 수도 돌려준다
 */
export function insertSuggestion(
  current: RequirementResponse,
  s: ResponseSuggestion,
  picked: Picked,
): { response: RequirementResponse; skipped: number } {
  let skipped = 0
  const merge = <R extends Record<string, string>>(rows: R[], add: R[], pick: number[]): R[] => {
    const kept = rows.filter((r) => !blank(r))
    const chosen = add.filter((_, i) => pick.includes(i))
    const room = Math.max(0, RESPONSE_LIMITS.rows - kept.length)
    skipped += Math.max(0, chosen.length - room)
    return [...kept, ...chosen.slice(0, room)]
  }
  return {
    response: {
      goal: picked.goal && s.goal ? s.goal : current.goal,
      strategies: merge(current.strategies, s.strategies, picked.strategies),
      tasks: merge(current.tasks, s.tasks, picked.tasks),
      risks: merge(current.risks, s.risks, picked.risks),
    },
    skipped,
  }
}
