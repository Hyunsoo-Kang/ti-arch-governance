import { z } from 'zod'

/**
 * 권고 결과(data-model AiAdvice.body `advice@2`, 047). 에이전트 제출(submit_advice 입력)과 저장 모양을 나눈다.
 * 제출은 AI가 채우는 필드만, 저장은 시스템이 검증·판정해 채운 필드(grounded·verdict·basis·conflict·tier 등)까지.
 * `advice@1`(007~046)은 읽을 때 normalizeAdvice로 새 구역을 비우고 등급을 다시 계산한다.
 */

export const SECTIONS = [
  'principles',
  'technologies',
  'decisions',
  'similar',
  'risks',
  'current',
  'directions',
  'questions',
  'assumptions',
  'gaps',
] as const
export type Section = (typeof SECTIONS)[number]
export const SECTION_PREFIX: Record<Section, string> = {
  principles: 'P',
  technologies: 'T',
  decisions: 'D',
  similar: 'S',
  risks: 'R',
  current: 'C',
  directions: 'O',
  questions: 'Q',
  assumptions: 'A',
  gaps: 'G',
}

/** 047 권고 단계: 사전영업(RFP 전) / RFP·요구사항. 054 제안 초안은 결과 모양이 달라 REQUEST_STAGES에만 있다 */
export const STAGES = ['presales', 'rfp'] as const
export type Stage = (typeof STAGES)[number]

/** 단계마다 보여 주는 구역과 순서. 비어 있는 구역은 화면에서 뺀다 */
export const STAGE_SECTIONS: Record<Stage, readonly Section[]> = {
  // 권고서: 결론 뒤에 기술 판정·근거 결정·사례, 질문은 맨 뒤
  rfp: ['technologies', 'principles', 'decisions', 'similar', 'current', 'risks', 'gaps', 'questions'],
  // 미팅 브리프: 물어볼 것과 제안 방향이 먼저
  presales: ['questions', 'directions', 'current', 'risks', 'assumptions', 'technologies', 'gaps'],
}

/** 요청이 가질 수 있는 단계(DB AiAdviceStage) */
export const REQUEST_STAGES = [...STAGES, 'proposal'] as const
export type RequestStage = (typeof REQUEST_STAGES)[number]
export const isAdviceStage = (stage: RequestStage): stage is Stage => stage !== 'proposal'
/** 권고 화면·배치용 단계. 제안 초안 요청은 권고 결과가 없으니 쓰일 일이 없지만 타입상 rfp로 둔다 */
export const adviceStage = (stage: RequestStage): Stage => (isAdviceStage(stage) ? stage : 'rfp')

/** 사실 주장이 아니라 충족도에 세지 않는 구역(질문·가정·빈칸은 본래 근거가 없다) */
export const OPEN_SECTIONS: readonly Section[] = ['questions', 'assumptions', 'gaps']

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

const concern = z
  .string()
  .max(40)
  .optional()
  .describe('이 주장이 다루는 관심사(인증·배치·메시징·DB·가용성·보안 등). 같은 관심사는 같은 이름으로')

const claimInput = z.object({
  statement: z.string().min(1).max(400).describe('주장 한 문장'),
  rationale: z.string().max(1200).describe('이유'),
  confidence,
  citations,
  sourceRefs,
  concern,
})

const tradeoff = z.array(z.string().min(1).max(200)).max(5)
const directionInput = claimInput.extend({
  pros: tradeoff.describe('장점'),
  cons: tradeoff.describe('단점·위험'),
})

export const ASSUMPTION_STATUSES = ['confirmed', 'changed', 'unknown'] as const
export type AssumptionStatus = (typeof ASSUMPTION_STATUSES)[number]
const assumptionCheck = z.object({
  key: z
    .string()
    .regex(/^A-\d{1,2}$/)
    .describe('<presales>의 가정 key(A-n)'),
  status: z.enum(ASSUMPTION_STATUSES).describe('맞음·바뀜·모름'),
  note: z.string().max(300).describe('요구사항의 어떤 내용 때문인지'),
})

const technologyClaimInput = claimInput.extend({
  stance: z.enum(['recommend', 'avoid', 'consider']).describe('권장·피해야 함·검토'),
  technology: z.string().min(1).max(80).describe('기술 이름(버전은 version에)'),
  version: z
    .string()
    .max(40)
    .optional()
    .describe('특정 버전을 권하거나 피하면 그 버전(예: 8, 11g, 19c). 기준선 판정이 버전마다 다르다'),
})

export const adviceSubmission = z.object({
  summary: z.string().min(1).max(600).describe('권고 요약'),
  scopeNote: z.string().max(400).optional().describe('근거가 부족하면 그 사실'),
  principles: z.array(claimInput).max(10).optional().describe('적용해야 할 원칙'),
  technologies: z.array(technologyClaimInput).max(15).optional().describe('기술 권고'),
  decisions: z.array(claimInput).max(10).optional().describe('참고할 기존 결정(ADR)'),
  similar: z.array(claimInput).max(10).optional().describe('유사 시스템의 리뷰·컴플라이언스 판정'),
  risks: z.array(claimInput).max(10).optional().describe('예상 리스크와 확인할 질문'),
  current: z.array(claimInput).max(10).optional().describe('현행 시스템의 위험(<current_systems>를 보고)'),
  directions: z.array(directionInput).max(3).optional().describe('제안 방향 2~3개'),
  questions: z.array(claimInput).max(10).optional().describe('고객·요청자에게 물을 질문'),
  assumptions: z.array(claimInput).max(10).optional().describe('지금 정보로 세운 가정'),
  gaps: z
    .array(claimInput)
    .max(10)
    .optional()
    .describe('근거를 못 찾은 관심사: statement=정해야 할 것, rationale=확인할 질문과 첫 결정 제안'),
  assumptionChecks: z.array(assumptionCheck).max(10).optional().describe('<presales> 가정 대조'),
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
  /** 판정한 기준선 항목이 덮는 버전(예: "8 이하") */
  versions?: string
  /** 버전 없이 판정했는데 버전마다 판정이 다르다 */
  versionUnclear?: boolean
}

/** 047 근거 등급(높은 순). 시스템이 인용·판정·사실·자료로 정한다 — AI가 스스로 매기지 않는다 */
export const TIERS = ['internal', 'standard', 'reference', 'material', 'general'] as const
export type Tier = (typeof TIERS)[number]

export interface StoredClaim {
  key: string
  statement: string
  rationale: string
  confidence: 'high' | 'medium' | 'low'
  stance?: 'recommend' | 'avoid' | 'consider'
  technology?: { id: string | null; name: string; version?: string | null }
  basis?: 'baseline' | 'ai_opinion'
  baselineVerdict?: BaselineVerdict | null
  conflict: boolean
  scope?: { divisionCode: string; projectCode: string | null } | null
  citations: StoredCitation[]
  sourceRefs: { attachmentId: string; page: number }[]
  grounded: boolean
  support?: ClaimSupport
  /** 047 — 아래 다섯은 advice@1에 없다 */
  tier?: Tier
  concern?: string
  /** 시스템이 붙인 공개 정보(기술 동향·서버 구성) 한 줄씩 */
  facts?: string[]
  pros?: string[]
  cons?: string[]
}

export type CoverageLevel = 'grounded' | 'thin' | 'none'
export interface Coverage {
  counts: Record<Tier, number>
  level: CoverageLevel
}

export const EXPERIENCE_LEVELS = ['familiar', 'partial', 'new'] as const
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number]

/** 시스템이 현행 위험에 다는 관심사 — 경험(해 본 일인지)을 셀 때는 빼야 한다 */
export const CURRENT_SYSTEM_CONCERN = '현행 시스템'

/** 이 회사가 해 본 유형인가(047): 관심사 가운데 사내 기록이 있는 것의 몫 */
export interface Experience {
  level: ExperienceLevel
  /** 사내 기록이 있는 관심사(현행 시스템 제외, 나온 순서) */
  known: string[]
  /** 사내 기록이 없는 관심사 — 처음 해 보는 부분 */
  unknown: string[]
  /** 사내 기록으로 뒷받침된 비슷한 사례 수 */
  similar: number
}

export interface ConcernSummary {
  name: string
  /** 그 관심사 주장들 중 가장 높은 등급 */
  tier: Tier
  claimKeys: string[]
  /** 빈칸(gaps)이 있는 관심사 */
  gap: boolean
}

export interface AssumptionCheck {
  key: string
  status: AssumptionStatus
  note: string
}

export interface StoredAdvice {
  schema: 'advice@1' | 'advice@2'
  summary: string
  scopeNote: string | null
  sections: Record<Section, StoredClaim[]>
  coverage?: Coverage
  concerns?: ConcernSummary[]
  assumptionChecks?: AssumptionCheck[]
}

type ClaimInput = z.infer<typeof claimInput> &
  Partial<Pick<z.infer<typeof technologyClaimInput>, 'stance' | 'technology' | 'version'>> &
  Partial<Pick<z.infer<typeof directionInput>, 'pros' | 'cons'>>

/** 제출을 저장 모양의 뼈대로 바꾼다(인용 판정·기술 판정 전, 모든 인용은 아직 미판정 → 검증기가 채움) */
export function skeletonOf(submission: AdviceSubmission): StoredAdvice {
  const claims = (section: Section) =>
    ((submission[section] ?? []) as ClaimInput[]).map((c, i): StoredClaim => ({
      key: `${SECTION_PREFIX[section]}-${i + 1}`,
      statement: c.statement,
      rationale: c.rationale,
      confidence: c.confidence,
      ...(c.stance && c.technology
        ? {
            stance: c.stance,
            technology: { id: null, name: c.technology, version: c.version?.trim() || null },
          }
        : {}),
      conflict: false,
      citations: [...new Set(c.citations.map((r) => r.trim()))].map((ref) => ({
        ref,
        verdict: 'removed' as const,
      })),
      sourceRefs: c.sourceRefs ?? [],
      grounded: false,
      ...(c.concern?.trim() ? { concern: c.concern.trim() } : {}),
      ...(c.pros && c.cons ? { pros: c.pros, cons: c.cons } : {}),
    }))
  return {
    schema: 'advice@2',
    summary: submission.summary,
    scopeNote: submission.scopeNote?.trim() || null,
    sections: Object.fromEntries(SECTIONS.map((s) => [s, claims(s)])) as Record<Section, StoredClaim[]>,
    assumptionChecks: submission.assumptionChecks ?? [],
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
