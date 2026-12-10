import { z } from 'zod'
import { tokensOf, type StoredFinding, type StoredMatrixRow, type StoredOutline } from './proposal.js'

/**
 * 056 제안 초안 팔로업: 가정(A-n)·질문(Q-n) 상태, 변경 반영, 확정판.
 * 골격은 처음 기록으로 두고 상태만 쌓는다. 마지막으로 본문에 반영한 상태와 비교해 반영 대기를 계산한다.
 */

export const ASSUMPTION_STATUSES = ['open', 'confirmed', 'changed', 'rejected'] as const
export const QUESTION_STATUSES = ['open', 'answered', 'dropped'] as const
export const ITEM_STATUSES = ['open', 'confirmed', 'changed', 'rejected', 'answered', 'dropped'] as const
export type AssumptionStatus = (typeof ASSUMPTION_STATUSES)[number]
export type QuestionStatus = (typeof QUESTION_STATUSES)[number]
export type ItemStatus = (typeof ITEM_STATUSES)[number]
export type ItemKind = 'assumption' | 'question'

export const FOLLOWUP_LIMITS = {
  /** 바뀜·틀림 가정의 새 내용·이유 */
  assumptionContent: 500,
  /** 질문 답 */
  answer: 1_000,
  note: 500,
  instruction: 500,
  releaseNote: 500,
  /** 반영 1회에 다시 쓰는 장 */
  applySections: 10,
  /** 회의록에서 찾기: 요청마다 KST 하루 */
  suggestPerDay: 20,
  suggestQuote: 200,
} as const

/** 본문을 바꾸는 상태. 이 상태로 가거나 이 상태에서 벗어나면 다시 써야 한다 */
const REWRITES: ReadonlySet<ItemStatus> = new Set(['changed', 'rejected', 'answered'])
export const rewrites = (status: ItemStatus): boolean => REWRITES.has(status)

export const kindOfKey = (key: string): ItemKind | null =>
  /^A-\d{1,2}$/.test(key) ? 'assumption' : /^Q-\d{1,2}$/.test(key) ? 'question' : null

export const statusesOf = (kind: ItemKind): readonly ItemStatus[] =>
  kind === 'assumption' ? ASSUMPTION_STATUSES : QUESTION_STATUSES

/** 내용이 필요한 상태(바뀜: 새 내용, 틀림: 이유, 답함: 고객 답) */
export const needsContent = (status: ItemStatus): boolean => REWRITES.has(status)

export const contentMax = (kind: ItemKind): number =>
  kind === 'assumption' ? FOLLOWUP_LIMITS.assumptionContent : FOLLOWUP_LIMITS.answer

export interface StoredItem {
  key: string
  kind: ItemKind
  status: ItemStatus
  content: string | null
  documentId: string | null
  note: string | null
  appliedStatus: ItemStatus
  appliedContent: string | null
  appliedAt: Date | null
  updatedBy: string
  updatedAt: Date
}

/** 상태가 없는 항목(아직 아무도 바꾸지 않음) */
export const openItem = (
  key: string,
  kind: ItemKind,
): Pick<StoredItem, 'key' | 'kind' | 'status' | 'content'> => ({
  key,
  kind,
  status: 'open',
  content: null,
})

/**
 * 반영 대기: 지금 (상태, 내용)이 반영한 것과 다르고, 둘 중 하나라도 본문을 바꾸는 상태다.
 * "미확인 → 확인됨"은 본문을 바꾸지 않는다. "바뀜 → 확인됨"은 원래 가정으로 다시 써야 한다.
 */
export function pending(
  item: Pick<StoredItem, 'status' | 'content' | 'appliedStatus' | 'appliedContent'>,
): boolean {
  const same = item.status === item.appliedStatus && (item.content ?? '') === (item.appliedContent ?? '')
  return !same && (rewrites(item.status) || rewrites(item.appliedStatus))
}

/** 본문 토큰으로 가정에 기댄 장, 질문은 그 질문의 affects(실제 장 키만) */
export function affectedSections(
  key: string,
  outline: Pick<StoredOutline, 'questions'>,
  sections: readonly { key: string; body: string }[],
): string[] {
  const kind = kindOfKey(key)
  if (kind === 'question') {
    const affects = new Set(outline.questions.find((q) => q.key === key)?.affects ?? [])
    return sections.filter((s) => affects.has(s.key)).map((s) => s.key)
  }
  return sections
    .filter((s) => tokensOf(s.body).some((t) => t.kind === 'assumption' && t.key === key))
    .map((s) => s.key)
}

interface ItemText {
  key: string
  status: ItemStatus
  content: string | null
}

const original = (outline: Pick<StoredOutline, 'assumptions' | 'questions'>, key: string): string =>
  outline.assumptions.find((a) => a.key === key)?.statement ??
  outline.questions.find((q) => q.key === key)?.question ??
  ''

/** 한 항목이 본문에서 어떻게 쓰여야 하는지(지시문·확정 사항 공용) */
function itemLine(outline: Pick<StoredOutline, 'assumptions' | 'questions'>, item: ItemText): string {
  const was = original(outline, item.key)
  switch (item.status) {
    case 'confirmed':
      return `- ${item.key} 확인됨: "${was}" — 고객이 맞다고 했다. 사실로 쓴다(토큰 ⟦가정 ${item.key}⟧은 그대로 둔다)`
    case 'changed':
      return `- ${item.key} 바뀜: 원래 "${was}" → 고객 답 "${item.content ?? ''}". 새 내용으로 쓴다(토큰 ⟦가정 ${item.key}⟧은 그대로 둔다)`
    case 'rejected':
      return `- ${item.key} 틀림: "${was}"는 성립하지 않는다(이유: ${item.content ?? ''}). 이 가정에 기대지 말고, 기대던 서술을 고친다. 토큰 ⟦가정 ${item.key}⟧은 쓰지 않는다`
    case 'answered':
      return `- ${item.key} 고객 답: 질문 "${was}" → "${item.content ?? ''}". 사실로 쓰고 근거 토큰 ⟦확인 ${item.key}⟧을 단다`
    case 'open':
      return `- ${item.key} 미확인으로 되돌림: "${was}"는 다시 가정이다(⟦가정 ${item.key}⟧)`
    case 'dropped':
      return `- ${item.key} 묻지 않기로 했다`
  }
}

/**
 * 장 쓰기 입력의 "확정 사항" 블록. 확인·바뀜·틀림 가정과 답한 질문만. 없으면 빈 문자열
 */
export function confirmedBlock(
  outline: Pick<StoredOutline, 'assumptions' | 'questions'>,
  items: readonly ItemText[],
): string {
  const settled = items.filter((i) => i.status !== 'open' && i.status !== 'dropped')
  if (settled.length === 0) return ''
  return ['## 확정 사항(고객 확인, 최우선)', ...settled.map((i) => itemLine(outline, i))].join('\n')
}

/** 변경 반영 지시문: 그 장에 걸린 반영 대기 항목 + 사람 지시 */
export function followupInstruction(
  outline: Pick<StoredOutline, 'assumptions' | 'questions'>,
  items: readonly ItemText[],
  extra: string | null,
): string {
  return [
    '고객 확인 내용을 이 장에 반영해 다시 쓴다. 아래 항목에 기댄 서술·표·도식을 모두 맞추고, 나머지는 앞 판을 유지한다.',
    ...items.map((i) => itemLine(outline, i)),
    ...(extra?.trim() ? [`추가 지시: ${extra.trim()}`] : []),
  ].join('\n')
}

/** 장에 저장하는 짧은 지시 표시(500자) */
export const applyLabel = (keys: readonly string[], extra: string | null): string =>
  `팔로업 반영: ${keys.join(', ')}${extra?.trim() ? ` · ${extra.trim()}` : ''}`.slice(
    0,
    FOLLOWUP_LIMITS.instruction,
  )

// ───────────────────────────── 확정판 ─────────────────────────────

export interface ReleaseWarnings {
  openAssumptions: number
  openQuestions: number
  unmet: number
  conflicts: number
  failedSections: number
}

export const WARNING_KEYS = [
  'openAssumptions',
  'openQuestions',
  'unmet',
  'conflicts',
  'failedSections',
] as const

export function releaseWarnings(input: {
  items: readonly { kind: ItemKind; status: ItemStatus }[]
  matrix: readonly StoredMatrixRow[]
  findings: readonly StoredFinding[]
  failedSections: number
}): ReleaseWarnings {
  return {
    openAssumptions: input.items.filter((i) => i.kind === 'assumption' && i.status === 'open').length,
    openQuestions: input.items.filter((i) => i.kind === 'question' && i.status === 'open').length,
    unmet: input.matrix.filter((r) => r.status === 'unmet').length,
    conflicts: input.findings.filter((f) =>
      ['baseline_conflict', 'principle_conflict', 'adr_conflict', 'solution_conflict'].includes(f.kind),
    ).length,
    failedSections: input.failedSections,
  }
}

export const warningTotal = (w: ReleaseWarnings): number => WARNING_KEYS.reduce((n, k) => n + w[k], 0)

/** 확정판에 담는 항목 사본 */
export interface ReleaseItem {
  key: string
  kind: ItemKind
  status: ItemStatus
  content: string | null
  documentId: string | null
  note: string | null
}

export interface ReleaseSide {
  sections: readonly { id: string; key: string; title: string; revision: number }[]
  items: readonly ReleaseItem[]
  matrix: readonly StoredMatrixRow[]
}

export interface ReleaseComparison {
  sections: { key: string; title: string; from: number | null; to: number | null; changed: boolean }[]
  items: { key: string; from: ItemStatus; to: ItemStatus; contentChanged: boolean }[]
  matrix: { requirementId: string; title: string; from: string | null; to: string | null }[]
}

/** 두 판(또는 판과 지금)의 장 판·항목 상태·추적표 상태 변화. 글자 비교는 하지 않는다 */
export function compareReleases(from: ReleaseSide, to: ReleaseSide): ReleaseComparison {
  const keys = [...new Set([...from.sections.map((s) => s.key), ...to.sections.map((s) => s.key)])]
  const sections = keys.map((key) => {
    const a = from.sections.find((s) => s.key === key)
    const b = to.sections.find((s) => s.key === key)
    return {
      key,
      title: b?.title ?? a?.title ?? key,
      from: a?.revision ?? null,
      to: b?.revision ?? null,
      changed: a?.id !== b?.id,
    }
  })
  const itemKeys = [...new Set([...from.items.map((i) => i.key), ...to.items.map((i) => i.key)])]
  const items = itemKeys.flatMap((key) => {
    const a = from.items.find((i) => i.key === key)
    const b = to.items.find((i) => i.key === key)
    const fromStatus = a?.status ?? 'open'
    const toStatus = b?.status ?? 'open'
    const contentChanged = (a?.content ?? '') !== (b?.content ?? '')
    return fromStatus !== toStatus || contentChanged
      ? [{ key, from: fromStatus, to: toStatus, contentChanged }]
      : []
  })
  const before = new Map(from.matrix.map((r) => [r.requirementId, r.status]))
  const matrix = to.matrix.flatMap((r) => {
    const was = before.get(r.requirementId) ?? null
    return was === r.status
      ? []
      : [{ requirementId: r.requirementId, title: r.title, from: was, to: r.status }]
  })
  return { sections, items, matrix }
}

// ───────────────────────────── 회의록에서 찾기 ─────────────────────────────

export const suggestionSubmission = z.object({
  suggestions: z
    .array(
      z.object({
        key: z
          .string()
          .regex(/^[AQ]-\d{1,2}$/)
          .describe('가정 A-n 또는 질문 Q-n'),
        status: z.enum(['confirmed', 'changed', 'rejected', 'answered']),
        content: z
          .string()
          .max(FOLLOWUP_LIMITS.answer)
          .optional()
          .describe('바뀜: 새 내용, 틀림: 이유, 답함: 고객 답'),
        page: z.number().int().min(1).optional().describe('문서 쪽(있으면)'),
        quote: z.string().max(FOLLOWUP_LIMITS.suggestQuote).describe('문서의 근거 문장'),
      }),
    )
    .max(25),
})
export type SuggestionSubmission = z.infer<typeof suggestionSubmission>

/** 후보 정리: 없는 항목·이미 정한 항목·상태 종류가 안 맞는 것·내용 없는 것은 버린다 */
export function cleanSuggestions(
  submitted: SuggestionSubmission['suggestions'],
  open: ReadonlySet<string>,
  pageCount: number | null,
): SuggestionSubmission['suggestions'] {
  const seen = new Set<string>()
  return submitted.flatMap((s) => {
    const kind = kindOfKey(s.key)
    if (!kind || !open.has(s.key) || seen.has(s.key)) return []
    if (!statusesOf(kind).includes(s.status)) return []
    if (needsContent(s.status) && !s.content?.trim()) return []
    if (s.content && s.content.length > contentMax(kind)) return []
    seen.add(s.key)
    // 없는 쪽은 쪽만 뺀다(근거 문장은 남긴다)
    const { page, ...rest } = s
    return [page !== undefined && (pageCount === null || page <= pageCount) ? s : rest]
  })
}

// ───────────────────────────── 내보내기 ─────────────────────────────

const ITEM_LABEL: Record<ItemStatus, string> = {
  open: '미확인',
  confirmed: '확인됨',
  changed: '바뀜',
  rejected: '틀림',
  answered: '답함',
  dropped: '해당 없음',
}

/** 확정판 내보내기 머리 */
export function releaseHeader(release: { number: number; createdAt: Date; note: string }): string {
  const date = release.createdAt.toISOString().slice(0, 10)
  return [`> 확정판 v${release.number} · ${date}${release.note ? ` · ${release.note}` : ''}`].join('\n')
}

/** 확정판 내보내기 부록: 가정·확인 사항 */
export function releaseAppendix(
  outline: Pick<StoredOutline, 'assumptions' | 'questions'>,
  items: readonly ReleaseItem[],
  documentTitle: (id: string) => string | null,
): string {
  const state = (key: string) => items.find((i) => i.key === key)
  const source = (i: ReleaseItem | undefined) => {
    const doc = i?.documentId ? documentTitle(i.documentId) : null
    const parts = [doc ? `근거: ${doc}` : null, i?.note ? `메모: ${i.note}` : null].filter(Boolean)
    return parts.length > 0 ? ` (${parts.join(', ')})` : ''
  }
  const assumptions = outline.assumptions.map((a) => {
    const i = state(a.key)
    const status = i?.status ?? 'open'
    const content = i?.content ? ` → ${i.content}` : ''
    return `| ${a.key} | ${cell(a.statement)} | ${ITEM_LABEL[status]} | ${cell(content.replace(/^ → /, ''))}${cell(source(i))} |`
  })
  const questions = outline.questions.map((q) => {
    const i = state(q.key)
    const status = i?.status ?? 'open'
    return `| ${q.key} | ${cell(q.question)} | ${ITEM_LABEL[status]} | ${cell(i?.content ?? '')}${cell(source(i))} |`
  })
  return [
    '## 부록. 가정·확인 사항',
    '### 가정',
    '| 번호 | 가정 | 상태 | 확정 내용 |',
    '| --- | --- | --- | --- |',
    ...assumptions,
    '### 고객 확인 사항',
    '| 번호 | 질문 | 상태 | 고객 답 |',
    '| --- | --- | --- | --- |',
    ...questions,
  ].join('\n')
}

const cell = (value: string) => value.replace(/\|/g, '\\|').replace(/\n+/g, ' ')
