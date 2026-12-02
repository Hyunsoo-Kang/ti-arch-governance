import { z } from 'zod'

/**
 * 권고 결과(data-model AiAdvice.body `advice@1`). 에이전트 제출(submit_advice 입력)과 저장 모양을 나눈다.
 * 제출은 AI가 채우는 필드만, 저장은 시스템이 검증·판정해 채운 필드(grounded·verdict·basis·conflict 등)까지.
 */

export const SECTIONS = ['principles', 'technologies', 'decisions', 'similar', 'risks'] as const
export type Section = (typeof SECTIONS)[number]
export const SECTION_PREFIX: Record<Section, string> = {
  principles: 'P',
  technologies: 'T',
  decisions: 'D',
  similar: 'S',
  risks: 'R',
}

const confidence = z.enum(['high', 'medium', 'low']).describe('확신도')
const citations = z
  .array(z.string().max(80))
  .max(10)
  .describe(
    '도구 결과에서 본 인용만. 예: "BSL-TA-0003@v2 #7", "ADR-0012@v3", "REV-0004@v1 C-2". 근거가 없으면 빈 배열',
  )
const sourceRefs = z
  .array(z.object({ attachmentId: z.string().max(40), page: z.number().int().min(1).max(1000) }))
  .max(10)
  .optional()
  .describe('첨부 자료에서 나온 주장이면 [파일 p.N] 머리표의 파일 ID와 쪽')

const claimInput = z.object({
  statement: z.string().min(1).max(400).describe('주장 한 문장'),
  rationale: z.string().max(1200).describe('이유'),
  confidence,
  citations,
  sourceRefs,
})

const technologyClaimInput = claimInput.extend({
  stance: z.enum(['recommend', 'avoid', 'consider']).describe('권장·피해야 함·검토'),
  technology: z.string().min(1).max(80).describe('기술 이름'),
})

export const adviceSubmission = z.object({
  summary: z.string().min(1).max(600).describe('권고 요약'),
  scopeNote: z.string().max(400).optional().describe('근거가 부족하면 그 사실'),
  principles: z.array(claimInput).max(10).describe('적용해야 할 원칙'),
  technologies: z.array(technologyClaimInput).max(15).describe('기술 권고'),
  decisions: z.array(claimInput).max(10).describe('참고할 기존 결정(ADR)'),
  similar: z.array(claimInput).max(10).describe('유사 시스템의 리뷰·컴플라이언스 판정'),
  risks: z.array(claimInput).max(10).describe('예상 리스크와 확인할 질문'),
})
export type AdviceSubmission = z.infer<typeof adviceSubmission>

export type CitationVerdict = 'verified' | 'superseded' | 'removed'
export type RemovedReason =
  'not_found_or_forbidden' | 'not_retrieved' | 'invalid_item' | 'not_approved' | 'malformed'

export interface StoredCitation {
  ref: string
  verdict: CitationVerdict
  removedReason?: RemovedReason
  currentVersionNo?: number
  title?: string
  /** 011 보정 판정: 이 인용 내용이 주장을 뒷받침할 확률 */
  support?: number
}

/** 011 보정 판정: 주장을 가장 잘 뒷받침하는 인용의 확률과 판정 모델 */
export interface ClaimSupport {
  probability: number
  model: string
}

export interface BaselineVerdict {
  status: 'standard' | 'allowed' | 'assess' | 'sunset' | 'sunset_overdue' | 'forbidden'
  item: string | null
}

export interface StoredClaim {
  key: string
  statement: string
  rationale: string
  confidence: 'high' | 'medium' | 'low'
  stance?: 'recommend' | 'avoid' | 'consider'
  technology?: { id: string | null; name: string }
  basis?: 'baseline' | 'ai_opinion'
  baselineVerdict?: BaselineVerdict | null
  conflict: boolean
  scope?: { divisionCode: string; projectCode: string | null } | null
  citations: StoredCitation[]
  sourceRefs: { attachmentId: string; page: number }[]
  grounded: boolean
  support?: ClaimSupport
}

export interface StoredAdvice {
  schema: 'advice@1'
  summary: string
  scopeNote: string | null
  sections: Record<Section, StoredClaim[]>
}

/** 제출을 저장 모양의 뼈대로 바꾼다(인용 판정·기술 판정 전, 모든 인용은 아직 미판정 → 검증기가 채움) */
export function skeletonOf(submission: AdviceSubmission): StoredAdvice {
  const claims = (section: Section) =>
    submission[section].map((c, i): StoredClaim => ({
      key: `${SECTION_PREFIX[section]}-${i + 1}`,
      statement: c.statement,
      rationale: c.rationale,
      confidence: c.confidence,
      ...('stance' in c ? { stance: c.stance, technology: { id: null, name: c.technology } } : {}),
      conflict: false,
      citations: [...new Set(c.citations.map((r) => r.trim()))].map((ref) => ({
        ref,
        verdict: 'removed' as const,
      })),
      sourceRefs: c.sourceRefs ?? [],
      grounded: false,
    }))
  return {
    schema: 'advice@1',
    summary: submission.summary,
    scopeNote: submission.scopeNote?.trim() || null,
    sections: Object.fromEntries(SECTIONS.map((s) => [s, claims(s)])) as Record<Section, StoredClaim[]>,
  }
}

export const allClaims = (advice: StoredAdvice): StoredClaim[] => SECTIONS.flatMap((s) => advice.sections[s])

/** 확인률(FR-007) = 확인된 인용 ÷ AI가 낸 인용. superseded도 실제로 열리는 인용이라 확인으로 센다 */
export function citationStats(advice: StoredAdvice): { total: number; verified: number; removed: number } {
  const all = allClaims(advice).flatMap((c) => c.citations)
  const removed = all.filter((c) => c.verdict === 'removed').length
  return { total: all.length, verified: all.length - removed, removed }
}

export const noVerifiedGrounds = (advice: StoredAdvice): boolean => !allClaims(advice).some((c) => c.grounded)
