import { z } from 'zod'

/** 초안 점검 지적(data-model AiDraftFinding). 기준선 어긋남은 시스템이 만든다(research R10) */

export const AI_FINDING_CATEGORIES = [
  'missing_ground',
  'weak_answer',
  'design_mismatch',
  'weak_alternatives',
] as const
export type FindingCategory = 'baseline_conflict' | (typeof AI_FINDING_CATEGORIES)[number]

export const findingsSubmission = z.object({
  findings: z
    .array(
      z.object({
        category: z
          .enum(AI_FINDING_CATEGORIES)
          .describe('빠진 근거·약한 응답·설계와 응답의 어긋남·대안 비교 부족'),
        location: z
          .string()
          .min(1)
          .max(40)
          .describe('체크리스트 항목 "C-3" 또는 ADR 구역 context·options·decision·consequences'),
        message: z.string().min(1).max(800),
        citations: z.array(z.string().max(80)).max(10).describe('도구 결과에서 본 인용만'),
        suggestedGround: z.string().max(80).optional().describe('missing_ground일 때 추가할 근거 인용'),
      }),
    )
    .max(30),
})
export type FindingsSubmission = z.infer<typeof findingsSubmission>
