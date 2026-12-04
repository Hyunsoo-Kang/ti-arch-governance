import { z } from 'zod'
import { StoredShapeError } from '../../../shared/json/stored.js'

/**
 * AI가 제안한 범위(ai_request.proposed_scope). JSON 열이라 쓸 때의 타입을 기억하지 않으므로(헌장 설계 원칙 6)
 * 쓰는 쪽(범위 확인 단계)과 읽는 쪽(저장소)이 이 한 모양을 공유하고, 읽을 때 형식을 확인한다.
 */
const choice = z.object({ code: z.string(), confidence: z.number() })

/** 011 범위 판정. 판정이 있을 때만 제안에 실린다 */
export const scopeJudgmentSchema = z.object({
  model: z.string(),
  division: choice,
  /** 프로젝트 코드 · new(새 프로젝트) · none(특정 프로젝트 없음) */
  project: z.object({ choice: z.string(), confidence: z.number() }),
  areas: z.object({ AA: z.number(), TA: z.number(), DA: z.number() }),
  /** 부문·프로젝트 신뢰도 중 낮은 쪽 */
  confidence: z.number(),
  agrees: z.boolean(),
  autoConfirmed: z.boolean(),
})

export type ScopeJudgment = z.infer<typeof scopeJudgmentSchema>

export const proposedScopeSchema = z.object({
  divisionCode: z.string(),
  projectCode: z.string().nullable(),
  newProjectName: z.string().nullable(),
  reason: z.string(),
  judgment: scopeJudgmentSchema.optional(),
})

export type ProposedScope = z.infer<typeof proposedScopeSchema>

/** 저장된 제안을 읽는다. 비어 있으면 null, 모양이 다르면 엉뚱한 범위를 보여 주지 않고 실패한다 */
export function readProposedScope(value: unknown): ProposedScope | null {
  if (value === null || value === undefined) return null
  const parsed = proposedScopeSchema.safeParse(value)
  if (!parsed.success) throw new StoredShapeError('범위 제안', value)
  return parsed.data
}
