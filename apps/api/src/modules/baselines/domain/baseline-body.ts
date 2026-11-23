import { z } from 'zod'
import { DIVISION_CODES, type DivisionCode } from '../../../shared/authz/index.js'
import { DomainError, type FieldError } from '../../../shared/errors/domain-error.js'
import { SPECS_MAX, type SpecInput, specValueSchema } from '../../../shared/spec/spec-field.js'
import { stripMarkdown } from '../../../shared/text/markdown.js'
import { checkRange, type VersionRange } from './version-range.js'

export const BASELINE_SCHEMA = 'baseline@1'
export const NAME_MAX = 120
const OVERVIEW_MAX = 10_000
const DESCRIPTION_MAX = 2000
export const ITEMS_MAX = 200
const SUMMARY_MAX = 1000

export const LEVELS = ['standard', 'allowed', 'assess', 'sunset', 'prohibited'] as const
export type Level = (typeof LEVELS)[number]
/** 대체 항목이 될 수 있는 수준(data-model Item.replacementNo) */
export const REPLACEMENT_LEVELS: readonly Level[] = ['standard', 'allowed', 'assess']
/** 대체 항목이 없으면 경고하는 수준 */
export const RETIRING_LEVELS: readonly Level[] = ['sunset', 'prohibited']

const DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON') as [DivisionCode, ...DivisionCode[]]
const DATE = /^\d{4}-\d{2}-\d{2}$/

export const scopeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('common') }).strict(),
  z.object({ kind: z.literal('divisions'), codes: z.array(z.enum(DIVISIONS)).min(1) }).strict(),
])

const itemSchema = z
  .object({
    no: z.number().int().positive(),
    technologyId: z.uuid(),
    categoryId: z.uuid(),
    minVersion: z.string().max(20).nullable(),
    maxVersion: z.string().max(20).nullable(),
    level: z.enum(LEVELS),
    sunsetOn: z.string().regex(DATE).nullable(),
    description: z.string().max(DESCRIPTION_MAX),
    replacementNo: z.number().int().positive().nullable(),
    /** US7: 없던 본문은 빈 배열로 읽는다(형식 이름 baseline@1 유지) */
    specs: z.array(specValueSchema).max(SPECS_MAX).default([]),
  })
  .strict()

const bodySchema = z
  .object({
    overview: z.string().max(OVERVIEW_MAX),
    scope: scopeSchema,
    items: z.array(itemSchema).max(ITEMS_MAX),
  })
  .strict()

export type BaselineScope = z.infer<typeof scopeSchema>
export type BaselineItem = z.infer<typeof itemSchema>
export type BaselineBody = z.infer<typeof bodySchema>
/** 편집기에서 받는 항목. 새 항목은 번호가 없고, 스펙은 틀 칸 키 또는 자유 칸 이름으로 받는다 */
export type ItemInput = Omit<BaselineItem, 'no' | 'specs'> & {
  no?: number | undefined
  specs?: readonly SpecInput[] | undefined
}
/** 형식·대상·스펙 확인을 마친 항목(번호 발급 전) */
export type CheckedItem = Omit<BaselineItem, 'no'> & { no?: number | undefined }

export function emptyBody(scope: BaselineScope): BaselineBody {
  return { overview: '', scope, items: [] }
}

/** 저장된 본문을 읽는다(data-model baseline@1). */
export function parseBody(raw: unknown): BaselineBody {
  const result = bodySchema.safeParse(raw)
  if (!result.success)
    throw new DomainError('validation', '기준선 본문 오류', {
      errors: [{ field: 'body', message: '기준선 본문 형식이 올바르지 않습니다' }],
    })
  return normalizeScope(result.data)
}

function normalizeScope(body: BaselineBody): BaselineBody {
  return body.scope.kind === 'divisions'
    ? { ...body, scope: { kind: 'divisions', codes: [...new Set(body.scope.codes)].sort() } }
    : body
}

export function checkName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.length > NAME_MAX)
    throw new DomainError('validation', '기준선 이름 오류', {
      errors: [{ field: 'name', message: `이름은 ${NAME_MAX}자 이하입니다` }],
    })
  return trimmed
}

export function checkOverview(overview: string): string {
  if (overview.length > OVERVIEW_MAX)
    throw new DomainError('validation', '개요 길이 오류', {
      errors: [{ field: 'overview', message: `개요는 ${OVERVIEW_MAX.toLocaleString('ko-KR')}자 이하입니다` }],
    })
  return overview
}

/**
 * 항목 하나의 형식을 확인한다(저장 시점). 내용 검사(겹침·기한 경과 등)는 readiness가 검토 요청 시점에 한다.
 * data-model Item.minVersion·maxVersion·sunsetOn·description·replacementNo
 */
export function checkItemShape<T extends ItemInput>(item: T, index: number): T {
  const field = `items.${index}`
  const errors: FieldError[] = []
  let range: VersionRange = { min: item.minVersion, max: item.maxVersion }
  try {
    range = checkRange(range, field)
  } catch (error) {
    if (error instanceof DomainError) errors.push(...(error.details.errors ?? []))
    else throw error
  }
  if (item.level !== 'sunset' && item.sunsetOn)
    errors.push({ field: `${field}.sunsetOn`, message: '퇴출 기한은 퇴출 예정 항목에만 둘 수 있습니다' })
  if (item.sunsetOn && !DATE.test(item.sunsetOn))
    errors.push({ field: `${field}.sunsetOn`, message: '날짜 형식은 YYYY-MM-DD입니다' })
  if (item.description.length > DESCRIPTION_MAX)
    errors.push({ field: `${field}.description`, message: `설명은 ${DESCRIPTION_MAX}자 이하입니다` })
  if (errors.length > 0) throw new DomainError('validation', '기준 항목 오류', { errors })
  return { ...item, minVersion: range.min, maxVersion: range.max }
}

/** 대체 항목은 같은 버전의 다른 항목, 그 수준은 표준·허용·검토 중이어야 한다. */
export function checkReplacements(items: readonly BaselineItem[]): void {
  const byNo = new Map(items.map((i) => [i.no, i]))
  const errors: FieldError[] = []
  items.forEach((item, index) => {
    if (item.replacementNo === null) return
    const target = byNo.get(item.replacementNo)
    if (!target || target.no === item.no || !REPLACEMENT_LEVELS.includes(target.level))
      errors.push({
        field: `items.${index}.replacementNo`,
        message: '대체 항목은 같은 기준선의 표준·허용·검토 중 항목만 고를 수 있습니다',
      })
  })
  if (errors.length > 0) throw new DomainError('validation', '대체 항목 오류', { errors })
}

export function scopeDivisions(scope: BaselineScope): DivisionCode[] {
  return scope.kind === 'common' ? ['COMMON'] : [...scope.codes]
}

/** 원칙 범위가 기준선 범위를 모두 덮는지(FR-008): 전사 공통 원칙이거나 기준선의 모든 부문을 포함 */
export function coversScope(principle: readonly DivisionCode[], baseline: readonly DivisionCode[]): boolean {
  if (principle.includes('COMMON')) return true
  if (baseline.includes('COMMON')) return false
  return baseline.every((d) => principle.includes(d))
}

export function summaryOf(overview: string): string {
  const first = overview.trim().split(/\n\s*\n/)[0] ?? ''
  return stripMarkdown(first).slice(0, SUMMARY_MAX)
}

/** 검색용 평문: 개요 + 항목 기술 이름·별칭 */
export function plainTextOf(body: BaselineBody, techNames: (id: string) => readonly string[]): string {
  return [stripMarkdown(body.overview), ...body.items.flatMap((i) => techNames(i.technologyId))]
    .filter(Boolean)
    .join(' ')
}
