import { z } from 'zod'
import type { StoredCitation } from './advice.js'

/**
 * 054 기술 아키텍처 제안 초안(`proposal@1`). 판정 목록(advice)과 달리 해법을 서술한다.
 * 에이전트 제출(submit_outline·submit_section·submit_proposal_findings)과 저장 모양을 둔다.
 * 본문 토큰: 인용 `⟦CODE@vN⟧`·`⟦CODE@vN #n⟧`, RFP 쪽 `⟦RFP p.N⟧`, 가정 `⟦가정 A-n⟧`,
 * 고객 답(056) `⟦확인 Q-n⟧`.
 */

export const PROPOSAL_SCHEMA = 'proposal@1'

export const PROPOSAL_LIMITS = {
  strategyNote: 2_000,
  documents: 3,
  requirements: 120,
  concerns: { min: 4, max: 10 },
  decisions: { min: 3, max: 7 },
  assumptions: 15,
  questions: 10,
  sectionBody: 6_000,
  /** 모델이 조금 넘겨도 버리지 않고 자른다 */
  sectionBodyHard: 8_000,
  instruction: 500,
} as const

/** 개요 장 키. 관심사 장은 골격의 concern key */
export const OVERVIEW_KEY = 'overview'

export const MATRIX_STATUSES = ['met', 'partial', 'unmet', 'out_of_scope'] as const
export type MatrixStatus = (typeof MATRIX_STATUSES)[number]

export const FINDING_KINDS = [
  'baseline_conflict',
  'principle_conflict',
  'adr_conflict',
  'solution_conflict',
  'uncovered',
  'unsupported_fact',
] as const
export type FindingKind = (typeof FINDING_KINDS)[number]
/** 모델이 내는 지적. 기준선 어긋남·미대응은 시스템이 계산한다 */
export const MODEL_FINDING_KINDS = [
  'principle_conflict',
  'adr_conflict',
  'solution_conflict',
  'unsupported_fact',
] as const

// ───────────────────────────── 제출(모델 입력) ─────────────────────────────

const citationList = z
  .array(z.string().max(80))
  .max(6)
  .describe('제약 목록이나 도구 결과에서 본 인용만. 예: "ADR-0002@v1", "BSL-TA-0001@v1 #24"')

export const outlineSubmission = z.object({
  summary: z.string().min(1).max(600).describe('제안 방향 요약 2~4문장'),
  requirements: z
    .array(
      z.object({
        id: z
          .string()
          .min(1)
          .max(40)
          .describe('요구사항 번호(예: REQ-INF-001, PER-1) 또는 번호 없는 요건 장(예: Ⅲ.2)'),
        title: z.string().min(1).max(120).describe('요구사항 이름'),
        page: z.number().int().min(1).max(1000).optional().describe('RFP 쪽'),
        technical: z
          .boolean()
          .describe('기술 아키텍처로 대응할 요구사항이면 true, 일정·조직·보고 같은 사업관리면 false'),
      }),
    )
    .max(PROPOSAL_LIMITS.requirements),
  concerns: z
    .array(
      z.object({
        key: z
          .string()
          .regex(/^[a-z][a-z0-9-]{1,38}$/)
          .describe(
            '영문 소문자 키(예: compute, data, availability, security, integration, ai-platform, migration)',
          ),
        title: z.string().min(1).max(60).describe('장 제목(예: 컴퓨트·플랫폼)'),
        requirementIds: z.array(z.string().max(40)).max(40).describe('이 장이 다룰 요구사항 번호'),
      }),
    )
    .min(PROPOSAL_LIMITS.concerns.min)
    .max(PROPOSAL_LIMITS.concerns.max),
  decisions: z
    .array(
      z.object({
        title: z.string().min(1).max(120).describe('결정할 것(예: 컴퓨트 방식)'),
        decision: z.string().min(1).max(300).describe('제안하는 결정'),
        alternatives: z.array(z.string().min(1).max(200)).max(4).describe('검토한 대안'),
        rationale: z.string().min(1).max(600).describe('이유'),
        citations: citationList,
      }),
    )
    .min(PROPOSAL_LIMITS.decisions.min)
    .max(PROPOSAL_LIMITS.decisions.max),
  assumptions: z
    .array(z.string().min(1).max(200))
    .max(PROPOSAL_LIMITS.assumptions)
    .describe('제안이 기대는 가정. 순서대로 A-1, A-2…가 된다'),
  questions: z
    .array(
      z.object({
        question: z.string().min(1).max(300),
        affects: z.array(z.string().max(40)).max(10).describe('답에 따라 바뀌는 장 키'),
      }),
    )
    .max(PROPOSAL_LIMITS.questions),
})
export type OutlineSubmission = z.infer<typeof outlineSubmission>

export const sectionSubmission = z.object({
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(PROPOSAL_LIMITS.sectionBodyHard).describe('마크다운 본문'),
  requirementIds: z.array(z.string().max(40)).max(60).describe('이 장이 대응한 요구사항 번호'),
  technologies: z
    .array(z.object({ name: z.string().min(1).max(80), version: z.string().max(40).optional() }))
    .max(30)
    .describe('본문에서 제안한 기술(제품). 버전이 있으면 version에'),
  matrix: z
    .array(
      z.object({
        requirementId: z.string().min(1).max(40),
        status: z.enum(MATRIX_STATUSES),
        note: z.string().min(1).max(300).describe('대응 요지 한두 문장, 미대응·범위 밖이면 이유'),
      }),
    )
    .max(60),
})
export type SectionSubmission = z.infer<typeof sectionSubmission>

export const findingsSubmission = z.object({
  findings: z
    .array(
      z.object({
        kind: z.enum(MODEL_FINDING_KINDS),
        sectionKey: z.string().max(40),
        quote: z.string().min(1).max(200).describe('문제가 된 본문 구절(그대로 옮김)'),
        message: z.string().min(1).max(400).describe('무엇이 어긋나는지와 고칠 방향'),
        citation: z.string().max(80).optional().describe('어긋나는 원칙·ADR 인용'),
      }),
    )
    .max(30),
})
export type FindingsSubmission = z.infer<typeof findingsSubmission>

// ───────────────────────────── 저장 ─────────────────────────────

export interface StoredRequirement {
  id: string
  title: string
  page: number | null
  technical: boolean
  /** RFP에서 뽑았는지, 고객사 원칙 이름에서 시스템이 더했는지 */
  source: 'rfp' | 'principle'
  /** 승인된 대응 전략이 있는 요구사항 원칙 인용(061) */
  response?: string
}

export interface StoredConcern {
  key: string
  title: string
  requirementIds: string[]
}

export interface StoredDecision {
  key: string
  title: string
  decision: string
  alternatives: string[]
  rationale: string
  citations: StoredCitation[]
}

export interface StoredOutline {
  schema: typeof PROPOSAL_SCHEMA
  summary: string
  requirements: StoredRequirement[]
  concerns: StoredConcern[]
  decisions: StoredDecision[]
  assumptions: { key: string; statement: string }[]
  questions: { key: string; question: string; affects: string[] }[]
}

export interface StoredMatrixRow {
  requirementId: string
  title: string
  status: MatrixStatus
  sectionKey: string | null
  note: string
}

export interface StoredFinding {
  key: string
  kind: FindingKind
  sectionKey: string | null
  quote: string | null
  message: string
  citation: string | null
  /** 기준선 어긋남: 승인된 ADR 예외가 있으면 그 ADR */
  exceptionAdr?: string | null
}

export interface SectionCitation extends StoredCitation {
  /** 이 프로젝트·고객사 밖 기록(참고 사례) */
  reference?: boolean
}

// ───────────────────────────── 토큰 ─────────────────────────────

const TOKEN = /⟦([^⟦⟧]*)⟧/g
const RFP_PAGE = /^RFP p\.(\d{1,4})$/
const ASSUMPTION = /^가정 (A-\d{1,2})$/
const ANSWER = /^확인 (Q-\d{1,2})$/

export type ProposalToken =
  | { kind: 'citation'; ref: string }
  | { kind: 'rfp'; page: number }
  | { kind: 'assumption'; key: string }
  | { kind: 'answer'; key: string }

export function classifyToken(inner: string): ProposalToken {
  const value = inner.trim()
  const rfp = RFP_PAGE.exec(value)
  if (rfp) return { kind: 'rfp', page: Number(rfp[1]) }
  const assumption = ASSUMPTION.exec(value)
  if (assumption?.[1]) return { kind: 'assumption', key: assumption[1] }
  const answer = ANSWER.exec(value)
  if (answer?.[1]) return { kind: 'answer', key: answer[1] }
  return { kind: 'citation', ref: value }
}

export function tokensOf(markdown: string): ProposalToken[] {
  return [...markdown.matchAll(TOKEN)].map((m) => classifyToken(m[1] ?? ''))
}

/**
 * 검증에 떨어진 토큰을 뺀다. keep이 false면 토큰만 지우고 문장은 남긴다(해법 서술은 인용 없이도 유효).
 */
export function dropTokens(markdown: string, keep: (token: ProposalToken) => boolean): string {
  return markdown.replace(TOKEN, (whole, inner: string) => (keep(classifyToken(inner)) ? whole : ''))
}

/** 내보내기: 사람이 읽는 꼴로. `⟦ADR-0002@v1⟧` → `(ADR-0002)`, 참고 사례는 `(참고 사례 ADR-0002)` */
export function readableTokens(markdown: string, reference: (ref: string) => boolean = () => false): string {
  return markdown.replace(TOKEN, (_, inner: string) => {
    const token = classifyToken(inner)
    if (token.kind === 'rfp') return `(RFP p.${token.page})`
    if (token.kind === 'assumption') return `(가정 ${token.key})`
    if (token.kind === 'answer') return `(고객 확인 ${token.key})`
    const label = token.ref.replace(/@v\d+/, '')
    return reference(token.ref) ? `(참고 사례 ${label})` : `(${label})`
  })
}

// ───────────────────────────── 요구사항 ─────────────────────────────

const BRACKET_ID = /^\[([^\]]{1,40})\]\s*(.*)$/

/** 고객사 원칙 이름 `[REQ-INF-001] 일정 내…` → 요구사항 번호·이름 */
export function requirementFromPrincipleName(name: string): { id: string; title: string } | null {
  const m = BRACKET_ID.exec(name.trim())
  if (!m?.[1]) return null
  return { id: m[1].trim(), title: (m[2] ?? '').trim() || m[1].trim() }
}

const normalizeId = (id: string) => id.trim().toUpperCase().replace(/\s+/g, '')

/**
 * RFP에서 뽑은 요구사항에 원칙 이름의 요구사항을 합친다. 같은 번호(대소문자·공백 무시)는 RFP 쪽을 남긴다.
 * 원칙에서 더한 것은 기술 여부를 모르니 기술로 둔다(점검에서 미대응이면 사람이 범위 밖으로 판단한다).
 * 대응 전략(061)이 있는 요구사항은 그 원칙 인용을 달고, 사람이 대응을 정했으니 기술로 본다(장 배정 대상).
 */
export function mergeRequirements(
  fromRfp: readonly Omit<StoredRequirement, 'source' | 'response'>[],
  principleNames: readonly string[],
  responses: readonly { requirementId: string; citation: string }[] = [],
): StoredRequirement[] {
  const merged = mergeRequirementList(fromRfp, principleNames)
  const byId = new Map(responses.map((r) => [normalizeId(r.requirementId), r.citation]))
  return merged.map((r) => {
    const citation = byId.get(normalizeId(r.id))
    return citation ? { ...r, technical: true, response: citation } : r
  })
}

function mergeRequirementList(
  fromRfp: readonly Omit<StoredRequirement, 'source' | 'response'>[],
  principleNames: readonly string[],
): StoredRequirement[] {
  const merged: StoredRequirement[] = []
  const seen = new Set<string>()
  for (const r of fromRfp) {
    const id = normalizeId(r.id)
    if (seen.has(id)) continue
    seen.add(id)
    merged.push({ ...r, id: r.id.trim(), source: 'rfp' })
  }
  for (const name of principleNames) {
    const r = requirementFromPrincipleName(name)
    if (!r || seen.has(normalizeId(r.id))) continue
    seen.add(normalizeId(r.id))
    merged.push({ id: r.id, title: r.title, page: null, technical: true, source: 'principle' })
  }
  return merged
}

/**
 * 장들의 추적표 행을 요구사항 순서로 모은다. 한 요구사항을 여러 장이 다루면 가장 나은 상태를 남긴다
 * (met > partial > out_of_scope > unmet). 어느 장도 다루지 않으면 기술 요구사항은 unmet, 아니면 out_of_scope.
 */
export function buildMatrix(
  requirements: readonly StoredRequirement[],
  rows: readonly { sectionKey: string; requirementId: string; status: MatrixStatus; note: string }[],
): StoredMatrixRow[] {
  const rank: Record<MatrixStatus, number> = { met: 3, partial: 2, out_of_scope: 1, unmet: 0 }
  const best = new Map<string, (typeof rows)[number]>()
  for (const row of rows) {
    const id = normalizeId(row.requirementId)
    const current = best.get(id)
    if (!current || rank[row.status] > rank[current.status]) best.set(id, row)
  }
  return requirements.map((r) => {
    const row = best.get(normalizeId(r.id))
    if (row)
      return {
        requirementId: r.id,
        title: r.title,
        status: row.status,
        sectionKey: row.status === 'out_of_scope' ? null : row.sectionKey,
        note: row.note,
      }
    return r.technical
      ? {
          requirementId: r.id,
          title: r.title,
          status: 'unmet',
          sectionKey: null,
          note: '어느 장도 다루지 않았다',
        }
      : {
          requirementId: r.id,
          title: r.title,
          status: 'out_of_scope',
          sectionKey: null,
          note: '사업관리 영역',
        }
  })
}

export function matrixCounts(matrix: readonly StoredMatrixRow[]): Record<MatrixStatus, number> {
  const counts: Record<MatrixStatus, number> = { met: 0, partial: 0, unmet: 0, out_of_scope: 0 }
  for (const row of matrix) counts[row.status]++
  return counts
}

const STATUS_LABEL: Record<MatrixStatus, string> = {
  met: '충족',
  partial: '부분',
  unmet: '미대응',
  out_of_scope: '범위 밖',
}

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)

/** 추적표 CSV(엑셀이 한글을 읽도록 BOM을 붙인다) */
export function matrixCsv(matrix: readonly StoredMatrixRow[], sectionTitle: (key: string) => string): string {
  const lines = [
    ['요구사항', '이름', '상태', '대응 장', '대응 요지'].join(','),
    ...matrix.map((r) =>
      [
        r.requirementId,
        r.title,
        STATUS_LABEL[r.status],
        r.sectionKey ? sectionTitle(r.sectionKey) : '',
        readableTokens(r.note),
      ]
        .map(csvCell)
        .join(','),
    ),
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

/** 장 본문을 한 문서로(내보내기). 장마다 `## 제목` */
export function proposalMarkdown(
  title: string,
  sections: readonly { title: string; body: string }[],
  reference: (ref: string) => boolean = () => false,
): string {
  const parts = [
    `# ${title}`,
    ...sections.map((s) => `## ${s.title}\n\n${readableTokens(s.body.trim(), reference)}`),
  ]
  return `${parts.join('\n\n')}\n`
}

/** 장 하나를 다시 쓸 수 있는 횟수(판 수) */
export const MAX_SECTION_REVISIONS = 20
