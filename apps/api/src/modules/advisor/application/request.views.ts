import { toolInputOf } from '../domain/tool-input.js'
import {
  allClaims,
  type AssumptionStatus,
  type ConcernSummary,
  type Coverage,
  type Experience,
  noVerifiedGrounds,
  type Section,
  SECTIONS,
  type StoredAdvice,
  type StoredClaim,
} from '../domain/advice.js'
import { experienceOf } from '../domain/grounding.js'
import { emptyRedactions, type Redactions } from '../domain/redaction.js'
import { displayId } from '../domain/request.js'
import type { DraftFindingRecord, RequestRecord, ToolCallEntry } from '../domain/request-record.js'
import { supportSummary, supportView } from './claim-support.js'
import { citationBase } from './tools/tool-kit.js'
import type { CitationCounts } from '../infrastructure/proposal.store.js'

const EXCERPT_CHARS = 120

export interface ClaimView extends Omit<StoredClaim, 'citations' | 'support'> {
  citations: {
    ref: string
    verdict: 'verified' | 'superseded'
    currentVersionNo: number | null
    title: string | null
    support: number | null
  }[]
  support: ReturnType<typeof supportView>
  removedCount: number
  /** 근거 산출물이 그사이 개정·폐기됨(US1-5) */
  changedSince: boolean
  removed?: { ref: string; reason: string | null }[]
}

export interface AdviceView {
  summary: string
  scopeNote: string | null
  noVerifiedGrounds: boolean
  citationTotal: number
  citationVerified: number
  citationRemoved: number
  support: ReturnType<typeof supportSummary>
  sections: Record<Section, ClaimView[]>
  /** 047 근거 충족도·관심사 지도·사전영업 가정 대조 */
  coverage: Coverage
  concerns: ConcernSummary[]
  experience: Experience
  assumptionChecks: { key: string; statement: string; status: AssumptionStatus; note: string }[]
}

export const storedAdvice = (request: RequestRecord): StoredAdvice | null => request.advice?.body ?? null

export const targetRef = (request: RequestRecord): string | null =>
  request.target ? `${request.target.code}@v${request.target.versionNo}` : null

export const storedRedactions = (request: RequestRecord): Redactions => ({
  ...emptyRedactions(),
  ...request.redactions,
})

export type RequestSummary = ReturnType<typeof requestSummary>

/**
 * proposal: 제안 초안(054)의 인용 수. 권고는 ai_advice에서 센다.
 * citationTotal null = 아직 결과가 없음, 0 = 결과는 있으나 낸 인용이 없음(확인률 없음)
 */
export function requestSummary(request: RequestRecord, proposal?: CitationCounts) {
  const counts =
    request.kind === 'proposal'
      ? (proposal ?? null)
      : request.advice
        ? { total: request.advice.citationTotal, verified: request.advice.citationVerified }
        : null
  return {
    id: request.id,
    displayId: displayId(request.id),
    kind: request.kind,
    status: request.status,
    stage: request.stage,
    excerpt: request.requirementText.slice(0, EXCERPT_CHARS),
    division: request.division?.code ?? null,
    project: request.project
      ? {
          id: request.project.id,
          code: request.project.code,
          name: request.project.name,
          division: request.project.division.code,
          status: request.project.status,
        }
      : null,
    verifiedRate: counts && counts.total > 0 ? counts.verified / counts.total : null,
    citationTotal: counts?.total ?? null,
    feedback: request.feedback,
    createdAt: request.createdAt.toISOString(),
  }
}

/** 지운 인용은 싣지 않는다(존재 비노출, R5). 감사자만 지운 인용과 사유를 본다 */
export function claimView(claim: StoredClaim, changed: ReadonlySet<string>, auditor: boolean): ClaimView {
  const shown = claim.citations.filter((c) => c.verdict !== 'removed')
  return {
    ...claim,
    citations: shown.map((c) => ({
      ref: c.ref,
      verdict: c.verdict as 'verified' | 'superseded',
      currentVersionNo: c.currentVersionNo ?? null,
      title: c.title ?? null,
      support: c.support ?? null,
    })),
    support: supportView(claim.support),
    removedCount: claim.citations.length - shown.length,
    changedSince: shown.some((c) => changed.has(citationBase(c.ref))),
    ...(auditor
      ? {
          removed: claim.citations
            .filter((c) => c.verdict === 'removed')
            .map((c) => ({ ref: c.ref, reason: c.removedReason ?? null })),
        }
      : {}),
  }
}

export function adviceView(
  advice: StoredAdvice,
  counts: { citationTotal: number; citationVerified: number; citationRemoved: number },
  changed: ReadonlySet<string>,
  auditor: boolean,
  /** 이어간 사전영업 권고(가정 문장을 붙인다) */
  presales: StoredAdvice | null = null,
): AdviceView {
  const assumptions = new Map(presales?.sections.assumptions.map((a) => [a.key, a.statement]) ?? [])
  return {
    summary: advice.summary,
    scopeNote: advice.scopeNote,
    noVerifiedGrounds: noVerifiedGrounds(advice),
    citationTotal: counts.citationTotal,
    citationVerified: counts.citationVerified,
    citationRemoved: counts.citationRemoved,
    support: supportSummary(allClaims(advice).map((c) => c.support)),
    sections: Object.fromEntries(
      SECTIONS.map((s) => [s, advice.sections[s].map((c) => claimView(c, changed, auditor))]),
    ) as Record<Section, ClaimView[]>,
    // normalizeAdvice가 읽을 때 채우므로 여기서는 늘 있다
    coverage: advice.coverage ?? {
      counts: { internal: 0, standard: 0, reference: 0, material: 0, general: 0 },
      level: 'none',
    },
    concerns: advice.concerns ?? [],
    experience: experienceOf(advice),
    assumptionChecks: (advice.assumptionChecks ?? []).map((c) => ({
      ...c,
      statement: assumptions.get(c.key) ?? '',
    })),
  }
}

export const findingView = (f: DraftFindingRecord) => ({
  seq: f.seq,
  category: f.category,
  source: f.source,
  location: f.location,
  message: f.message,
  citations: f.citations
    .filter((c) => c.verdict !== 'removed')
    .map((c) => ({ ref: c.ref, verdict: c.verdict, title: c.title ?? null })),
  suggestedGround: f.suggestedGround,
  resolution: f.resolution,
})

export const toolCallView = (r: ToolCallEntry) => ({
  seq: r.seq,
  phase: r.phase,
  tool: r.tool,
  args: r.args,
  input: toolInputOf(r.args),
  returnedCitations: r.returnedCitations,
  excludedByPolicy: r.excludedByPolicy,
  truncated: r.truncated,
  durationMs: r.durationMs,
  error: r.error,
})
