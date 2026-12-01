import { z } from 'zod'
import { DIVISION_CODES } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

/** 평가 버전 본문(data-model cmp@1, research C2) */
export const CMP_SCHEMA = 'cmp@1'
/** 커널 title(data-model "제목 ≤120") */
export const TITLE_MAX = 120
/** data-model cmp@1.technologies */
export const TECHNOLOGIES_MAX = 60
const NOTE_MAX = 2_000
const LINKS_MAX = 5
const CITATIONS_MAX = 5
const LINK_NAME_MAX = 80
const URL_MAX = 500
const REMOVE_REASON_MIN = 5
const REMOVE_REASON_MAX = 500
export const OWN_REASON_MIN = 10
const OWN_REASON_MAX = 2_000

/** 산출물 버전 인용 문자열(`CODE@vN`, 기준선 항목은 `CODE@vN #n`) */
const VERSION_CITATION = /^(PRN|BSL|ADR|REV|CMP)(-(AA|TA|DA))?-\d{4,}@v\d+$/
const ITEM_CITATION = /^BSL(-(AA|TA|DA))?-\d{4,}@v\d+ #\d+$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

export const linkSchema = z
  .object({
    name: z.string().trim().min(1).max(LINK_NAME_MAX),
    url: z
      .string()
      .trim()
      .max(URL_MAX)
      .regex(/^https?:\/\/\S+$/),
  })
  .strict()
export type Link = z.infer<typeof linkSchema>

/**
 * 증빙 인용(data-model CitationRef). 리뷰는 버전·체크리스트 항목(C-n)·지적사항(F-n), ADR은 버전만.
 */
export const citationRefSchema = z
  .object({
    code: z.string().regex(/^(REV|ADR)(-(AA|TA|DA))?-\d{4,}$/),
    versionNo: z.number().int().positive(),
    target: z.enum(['version', 'checklist', 'finding']),
    no: z.number().int().positive().optional(),
  })
  .strict()
  .refine((c) => (c.target === 'version') === (c.no === undefined), { message: '항목 번호를 확인해 주세요' })
  .refine((c) => c.code.startsWith('REV-') || c.target === 'version', {
    message: 'ADR은 버전 전체만 인용할 수 있습니다',
  })
export type CitationRef = z.infer<typeof citationRefSchema>

export const SELF_ANSWERS = ['met', 'unmet', 'na'] as const
export type SelfAnswer = (typeof SELF_ANSWERS)[number]
export const JUDGMENTS = ['compliant', 'noncompliant', 'exception', 'na'] as const
export type Judgment = (typeof JUDGMENTS)[number]

export const selfSchema = z
  .object({
    answer: z.enum(SELF_ANSWERS).nullable(),
    note: z.string().max(NOTE_MAX),
    links: z.array(linkSchema).max(LINKS_MAX),
    citations: z.array(citationRefSchema).max(CITATIONS_MAX),
  })
  .strict()
export type SelfPart = z.infer<typeof selfSchema>

export const judgmentSchema = z
  .object({
    value: z.enum(JUDGMENTS).nullable(),
    note: z.string().max(NOTE_MAX),
    citations: z.array(citationRefSchema).max(CITATIONS_MAX),
  })
  .strict()
export type JudgmentPart = z.infer<typeof judgmentSchema>

export const exceptionSchema = z.union([
  z.object({ kind: z.literal('adr'), adr: z.string().regex(VERSION_CITATION) }).strict(),
  z
    .object({
      kind: z.literal('own'),
      reason: z.string().trim().min(OWN_REASON_MIN).max(OWN_REASON_MAX),
      expiresOn: z.string().regex(DATE),
    })
    .strict(),
])
export type ExceptionPart = z.infer<typeof exceptionSchema>

export const ITEM_KEY = /^[KB]-[1-9]\d*$/

export const itemSchema = z
  .object({
    key: z.string().regex(ITEM_KEY),
    self: selfSchema,
    judgment: judgmentSchema,
    exception: exceptionSchema.nullable(),
    prefill: z
      .object({ from: z.string().regex(VERSION_CITATION), expired: z.boolean() })
      .strict()
      .optional(),
  })
  .strict()
export type ItemRow = z.infer<typeof itemSchema>

export const technologySchema = z
  .object({
    technologyId: z.uuid(),
    source: z.enum(['adr', 'review', 'manual']),
    from: z.string().regex(VERSION_CITATION).optional(),
  })
  .strict()
export type TechnologyRow = z.infer<typeof technologySchema>

export const removedTechnologySchema = z
  .object({
    technologyId: z.uuid(),
    reason: z.string().trim().min(REMOVE_REASON_MIN).max(REMOVE_REASON_MAX),
  })
  .strict()
export type RemovedTechnology = z.infer<typeof removedTechnologySchema>

/** 기준선 대조 항목(B-n, research C9) */
export const baselineItemSchema = z
  .object({
    no: z.number().int().positive(),
    technologyId: z.uuid(),
    citation: z.string().regex(ITEM_CITATION),
    level: z.enum(['prohibited', 'sunset']),
    versionLabel: z.string().max(200),
    division: z.enum(DIVISION_CODES),
    adrCandidate: z.string().regex(VERSION_CITATION).optional(),
  })
  .strict()
export type BaselineItem = z.infer<typeof baselineItemSchema>

/** data-model cmp@1 */
export const cmpBodySchema = z
  .object({
    schema: z.literal(CMP_SCHEMA),
    technologies: z.array(technologySchema).max(TECHNOLOGIES_MAX),
    removedTechnologies: z.array(removedTechnologySchema),
    baselineItems: z.array(baselineItemSchema),
    /** 다음 기준선 대조 번호(B-n). 사라진 번호는 다시 쓰지 않는다 */
    nextBaselineNo: z.number().int().positive(),
    items: z.array(itemSchema),
  })
  .strict()
export type CmpBody = z.infer<typeof cmpBodySchema>

export function parseBody(value: unknown): CmpBody {
  return cmpBodySchema.parse(value)
}

export const kKey = (no: number): string => `K-${no}`
export const bKey = (no: number): string => `B-${no}`
export const isBaselineKey = (key: string): boolean => key.startsWith('B-')
export const keyNo = (key: string): number => Number(key.slice(2))

export const emptyItem = (key: string): ItemRow => ({
  key,
  self: { answer: null, note: '', links: [], citations: [] },
  judgment: { value: null, note: '', citations: [] },
  exception: null,
})

/**
 * 평가표·기준선 대조에 맞춘 항목 목록(research C2): K는 평가표 항목 순서, B는 대조 항목 번호 순서.
 * 있던 키는 값을 유지하고 없는 키는 빈 항목을 만들며, 사라진 키는 버린다.
 */
export function alignItems(
  items: readonly ItemRow[],
  templateNos: readonly number[],
  baselineNos: readonly number[],
): ItemRow[] {
  const byKey = new Map(items.map((i) => [i.key, i]))
  return [...templateNos.map(kKey), ...[...baselineNos].sort((a, b) => a - b).map(bKey)].map(
    (key) => byKey.get(key) ?? emptyItem(key),
  )
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

/** 본문 검증: 모양(zod) + K 키 집합 = 평가표 항목, B 키 집합 = 기준선 대조 항목(FR-012) */
export function checkBody(value: unknown, templateNos: readonly number[]): CmpBody {
  const parsed = cmpBodySchema.safeParse(value)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw invalid(issue?.path.join('.') || 'body', issue?.message ?? '평가 내용을 확인해 주세요')
  }
  const body = parsed.data
  const keys = body.items.map((i) => i.key)
  if (new Set(keys).size !== keys.length) throw invalid('items', '같은 항목이 두 번 있습니다')
  const expected = [...templateNos.map(kKey), ...body.baselineItems.map((b) => bKey(b.no))].sort()
  if (JSON.stringify([...keys].sort()) !== JSON.stringify(expected))
    throw invalid('items', '평가 항목이 평가표·기준선 대조와 다릅니다')
  const techs = body.technologies.map((t) => t.technologyId)
  if (new Set(techs).size !== techs.length) throw invalid('technologies', '같은 기술이 두 번 있습니다')
  return body
}

export function checkTitle(title: string): string {
  const trimmed = title.trim()
  if (trimmed.length === 0 || trimmed.length > TITLE_MAX)
    throw invalid('title', `제목은 1~${TITLE_MAX}자로 적어 주세요`)
  return trimmed
}

/** 커널 요약(목록·검색용): 응답·판정 수 */
export function summaryOf(body: CmpBody): string {
  const answered = body.items.filter((i) => i.self.answer !== null).length
  const judged = body.items.filter((i) => i.judgment.value !== null).length
  return `항목 ${body.items.length} · 자가 점검 ${answered} · 판정 ${judged}`
}

/** 검색용 평문: 설명·의견·예외 사유 */
export function plainTextOf(body: CmpBody): string {
  return body.items
    .flatMap((i) => [i.self.note, i.judgment.note, i.exception?.kind === 'own' ? i.exception.reason : ''])
    .filter(Boolean)
    .join('\n')
}

/** 증빙 인용 표시(`REV-0001@v2 C-3`, `REV-0001@v2 F-1`, `ADR-0004@v1`) */
export function citationRefText(c: CitationRef): string {
  const base = `${c.code}@v${c.versionNo}`
  if (c.target === 'checklist') return `${base} C-${c.no}`
  if (c.target === 'finding') return `${base} F-${c.no}`
  return base
}
