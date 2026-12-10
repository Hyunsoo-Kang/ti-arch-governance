import { RESPONSE_LIMITS } from '@tig/rules'
import { z } from 'zod'

/**
 * 069 AI 대응 전략 초안. 모델은 목표·전략·Task·위험을 제안하고, 사람이 골라 넣는다(저장은 평소 편집으로).
 * 한 번에 내는 행 수는 편집 상한보다 적게 — 고르기 쉽게
 */
export const DRAFT_ROWS = 6

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max * 2)
const titled = z.object({
  title: text(RESPONSE_LIMITS.title),
  detail: text(RESPONSE_LIMITS.detail).default(''),
})
const risky = z.object({
  risk: text(RESPONSE_LIMITS.title),
  mitigation: text(RESPONSE_LIMITS.detail).default(''),
})

export const responseDraftSubmission = z.object({
  goal: text(RESPONSE_LIMITS.goal).default(''),
  strategies: z
    .array(titled)
    .max(DRAFT_ROWS * 2)
    .default([]),
  tasks: z
    .array(titled)
    .max(DRAFT_ROWS * 2)
    .default([]),
  risks: z
    .array(risky)
    .max(DRAFT_ROWS * 2)
    .default([]),
  /** 모델이 기댄 가정이나 사람이 확인할 점(편집 칸에는 넣지 않는다) */
  notes: z.array(text(200)).max(5).default([]),
})
export type ResponseDraftSubmission = z.infer<typeof responseDraftSubmission>

export interface ResponseDraft {
  goal: string
  strategies: { title: string; detail: string }[]
  tasks: { title: string; detail: string }[]
  risks: { risk: string; mitigation: string }[]
  notes: string[]
}

const clip = (value: string, max: number) => (value.length > max ? value.slice(0, max) : value)

/** 편집 상한에 맞춰 자르고, 빈 행을 버리고, 행 수를 줄인다(저장 검증에 걸리지 않게) */
export function cleanResponseDraft(raw: ResponseDraftSubmission): ResponseDraft {
  const pairs = <A extends string, B extends string>(rows: Record<A | B, string>[], a: A, b: B) =>
    rows
      .map((r) => ({
        [a]: clip(r[a].trim(), RESPONSE_LIMITS.title),
        [b]: clip(r[b].trim(), RESPONSE_LIMITS.detail),
      }))
      .filter((r) => (r as Record<A, string>)[a] !== '')
      .slice(0, DRAFT_ROWS) as Record<A | B, string>[]
  return {
    goal: clip(raw.goal.trim(), RESPONSE_LIMITS.goal),
    strategies: pairs(raw.strategies, 'title', 'detail'),
    tasks: pairs(raw.tasks, 'title', 'detail'),
    risks: pairs(raw.risks, 'risk', 'mitigation'),
    notes: raw.notes.map((n) => n.trim()).filter(Boolean),
  }
}

export const isEmptyDraft = (d: ResponseDraft): boolean =>
  !d.goal && d.strategies.length + d.tasks.length + d.risks.length === 0

/** 069 사람마다 하루에 부를 수 있는 수(모델 비용) */
export const RESPONSE_DRAFT_DAILY_LIMIT = 30
