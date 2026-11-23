import { z } from 'zod'
import { DIVISION_CODES, type DivisionCode } from '../../../shared/authz/index.js'
import { DomainError, type FieldError } from '../../../shared/errors/domain-error.js'
import { stripMarkdown } from '../../../shared/text/markdown.js'

export const ADR_SCHEMA = 'adr@1'
/** 커널 title(data-model "title = 제목(1~120자)") */
export const TITLE_MAX = 120
const CONTEXT_MAX = 10_000
const RATIONALE_MAX = 10_000
const OPTION_NAME_MAX = 120
const OPTION_DESCRIPTION_MAX = 5_000
const LINE_MAX = 500
const LINES_MAX = 20
export const OPTIONS_MAX = 10
export const TECHNOLOGIES_MAX = 30
export const SYSTEMS_MAX = 10
export const REASON_MIN = 10
export const REASON_MAX = 2_000
const SUMMARY_MAX = 1000

const DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON') as [DivisionCode, ...DivisionCode[]]

export const scopeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('common') }).strict(),
  z.object({ kind: z.literal('divisions'), codes: z.array(z.enum(DIVISIONS)).min(1) }).strict(),
])

const line = z.string().min(1).max(LINE_MAX)
const lines = z.array(line).max(LINES_MAX)

/** data-model Option.no·name·description·pros·cons */
const optionSchema = z
  .object({
    no: z.number().int().positive(),
    name: z.string().min(1).max(OPTION_NAME_MAX),
    description: z.string().max(OPTION_DESCRIPTION_MAX),
    pros: lines,
    cons: lines,
  })
  .strict()

/** data-model Conflict.technologyId·citation·level·versionLabel·division */
export const conflictSchema = z
  .object({
    technologyId: z.uuid(),
    citation: z.string().min(1).max(60),
    level: z.enum(['prohibited', 'sunset']),
    versionLabel: z.string().max(60),
    division: z.enum(DIVISION_CODES as unknown as [DivisionCode, ...DivisionCode[]]),
  })
  .strict()

const bodySchema = z
  .object({
    /** 적용 범위. 검토 공통 모듈이 본문에서 범위를 읽으므로(ReviewProfile.scopeOf) 원칙·기준선처럼 본문에 둔다 */
    scope: scopeSchema,
    context: z.string().max(CONTEXT_MAX),
    drivers: lines,
    options: z.array(optionSchema).max(OPTIONS_MAX),
    decision: z
      .object({ optionNo: z.number().int().positive(), rationale: z.string().max(RATIONALE_MAX) })
      .strict()
      .nullable(),
    consequences: z.object({ positive: lines, negative: lines, risks: lines }).strict(),
    technologyIds: z.array(z.uuid()).max(TECHNOLOGIES_MAX),
    systemIds: z.array(z.uuid()).max(SYSTEMS_MAX),
    exception: z
      .object({
        reason: z.string().min(REASON_MIN).max(REASON_MAX),
        conflicts: z.array(conflictSchema).max(200),
      })
      .strict()
      .nullable(),
  })
  .strict()

export type AdrScope = z.infer<typeof scopeSchema>
export type AdrOption = z.infer<typeof optionSchema>
export type AdrBody = z.infer<typeof bodySchema>
export type StoredConflict = z.infer<typeof conflictSchema>
export type Consequences = AdrBody['consequences']

/** 편집기에서 받는 대안. 새 대안은 번호가 없다 */
export interface OptionInput {
  no?: number | undefined
  name: string
  description?: string | undefined
  pros?: readonly string[] | undefined
  cons?: readonly string[] | undefined
}

export function emptyBody(scope: AdrScope): AdrBody {
  return {
    scope,
    context: '',
    drivers: [],
    options: [],
    decision: null,
    consequences: { positive: [], negative: [], risks: [] },
    technologyIds: [],
    systemIds: [],
    exception: null,
  }
}

/** 저장된 본문을 읽는다(data-model adr@1). */
export function parseBody(raw: unknown): AdrBody {
  const result = bodySchema.safeParse(upgradeLegacy(raw))
  if (!result.success)
    throw new DomainError('validation', 'ADR 본문 오류', {
      errors: [{ field: 'body', message: 'ADR 본문 형식이 올바르지 않습니다' }],
    })
  const body = result.data
  return body.scope.kind === 'divisions'
    ? { ...body, scope: { kind: 'divisions', codes: [...new Set(body.scope.codes)].sort() } }
    : body
}

/**
 * 004 이전(공통 기반 단계)에 만든 ADR 본문은 `context`·문자열 `decision` 정도만 있고 `scope`가 없다.
 * 그런 본문만 새 형식으로 옮겨 읽는다: 범위는 전사 공통, 문자열 결정은 대안 1개 + 그 대안을 결정으로.
 * `scope`가 있는 본문은 그대로 엄격하게 검사한다.
 */
export function upgradeLegacy(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw) || 'scope' in raw) return raw
  const old = raw as Record<string, unknown>
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '')
  const decision = text(old['decision'], OPTION_NAME_MAX).trim()
  return {
    ...emptyBody({ kind: 'common' }),
    context: text(old['context'], CONTEXT_MAX),
    ...(decision
      ? {
          options: [{ no: 1, name: decision, description: '', pros: [], cons: [] }],
          decision: { optionNo: 1, rationale: '' },
        }
      : {}),
  }
}

export function scopeDivisions(scope: AdrScope): DivisionCode[] {
  return scope.kind === 'common' ? ['COMMON'] : [...scope.codes]
}

function invalid(errors: FieldError[]): DomainError {
  return new DomainError('validation', 'ADR 입력 오류', { errors })
}

export function checkTitle(title: string): string {
  const trimmed = title.trim().replace(/\s+/g, ' ')
  if (trimmed.length > TITLE_MAX)
    throw invalid([{ field: 'title', message: `제목은 ${TITLE_MAX}자 이하입니다` }])
  return trimmed
}

/** 문장 목록: 앞뒤 공백을 지우고 빈 줄은 버린다(data-model drivers·pros·cons·consequences: 각 1~500자, 최대 20개). */
export function checkLines(values: readonly string[], field: string): string[] {
  const kept = values.map((v) => v.trim().replace(/\s+/g, ' ')).filter(Boolean)
  const errors: FieldError[] = []
  if (kept.length > LINES_MAX) errors.push({ field, message: `최대 ${LINES_MAX}개입니다` })
  kept.forEach((v, i) => {
    if (v.length > LINE_MAX)
      errors.push({ field: `${field}.${i}`, message: `한 줄은 ${LINE_MAX}자 이하입니다` })
  })
  if (errors.length > 0) throw invalid(errors)
  return kept
}

/** 글 칸 길이(data-model context·rationale 10,000자, Option.description 5,000자) */
export function checkText(value: string, field: string, max: number): string {
  if (value.length > max) throw invalid([{ field, message: `${max.toLocaleString('ko-KR')}자 이하입니다` }])
  return value
}

export const LIMITS = { CONTEXT_MAX, RATIONALE_MAX, OPTION_NAME_MAX, OPTION_DESCRIPTION_MAX } as const

/** 대안 하나의 형식(data-model Option.name 1~120자 등). 번호는 option-numbering이 매긴다 */
export function checkOption(
  option: OptionInput,
  index: number,
): Omit<AdrOption, 'no'> & { no?: number | undefined } {
  const field = `options.${index}`
  const name = option.name.trim().replace(/\s+/g, ' ')
  if (name.length < 1 || name.length > OPTION_NAME_MAX)
    throw invalid([{ field: `${field}.name`, message: `대안 이름은 1~${OPTION_NAME_MAX}자입니다` }])
  return {
    no: option.no,
    name,
    description: checkText(option.description ?? '', `${field}.description`, OPTION_DESCRIPTION_MAX),
    pros: checkLines(option.pros ?? [], `${field}.pros`),
    cons: checkLines(option.cons ?? [], `${field}.cons`),
  }
}

/** 예외 사유(data-model adr@1.exception.reason 10~2,000자) */
export function checkReason(reason: string): string {
  const trimmed = reason.trim()
  if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX)
    throw invalid([
      {
        field: 'exceptionReason',
        message: `예외 사유는 ${REASON_MIN}~${REASON_MAX.toLocaleString('ko-KR')}자입니다`,
      },
    ])
  return trimmed
}

/** 목록·검색 요약: 결정 대안 이름 + 이유 첫 문단(data-model summary, 최대 1000자) */
export function summaryOf(body: AdrBody): string {
  const option = body.options.find((o) => o.no === body.decision?.optionNo)
  const reason = stripMarkdown((body.decision?.rationale.trim().split(/\n\s*\n/)[0] ?? '').trim())
  return [option?.name, reason].filter(Boolean).join(' — ').slice(0, SUMMARY_MAX)
}

/** 검색용 평문: 배경 + 대안 이름 + 결정 이유 */
export function plainTextOf(body: AdrBody): string {
  return [
    stripMarkdown(body.context),
    ...body.options.map((o) => o.name),
    stripMarkdown(body.decision?.rationale ?? ''),
    ...body.drivers,
  ]
    .filter(Boolean)
    .join(' ')
}
