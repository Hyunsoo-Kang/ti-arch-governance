import {
  TITLE_MAX as NAME_MAX,
  DOCUMENT_TEXT_MAX as FIELD_MAX,
  isRequirementPrinciple,
  RESPONSE_LIMITS,
  SUMMARY_MAX,
} from '@tig/rules'
import { z } from 'zod'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { type DocumentScope, normalizeScope, scopeSchema } from '../../../shared/scope/document-scope.js'
import { stripMarkdown } from '../../../shared/text/markdown.js'

export { stripMarkdown }
export { scopeClients, scopeDivisions, scopeFrom } from '../../../shared/scope/document-scope.js'

/** 기존 판(서술·근거·시사점). 읽기 전용 — 새 원칙·새 버전은 늘 V2(010) */
export const PRINCIPLE_SCHEMA_V1 = 'principle@1'
/** 실행형 원칙(010 data-model PrincipleBodyV2) */
export const PRINCIPLE_SCHEMA = 'principle@2'
export type PrincipleSchema = typeof PRINCIPLE_SCHEMA_V1 | typeof PRINCIPLE_SCHEMA
export const PRINCIPLE_FIELDS = ['statement', 'rationale', 'implications'] as const

const bodySchema = z
  .object({
    statement: z.string().max(FIELD_MAX),
    rationale: z.string().max(FIELD_MAX),
    implications: z.string().max(FIELD_MAX),
    scope: scopeSchema,
  })
  .strict()

export type PrincipleScope = DocumentScope
export type PrincipleBody = z.infer<typeof bodySchema>

export function emptyBody(scope: PrincipleScope): PrincipleBody {
  return { statement: '', rationale: '', implications: '', scope }
}

export function parseBody(raw: unknown): PrincipleBody {
  const result = bodySchema.safeParse(raw)
  if (!result.success) {
    const fields = [
      ...new Set(result.error.issues.map((i) => (i.path.length > 0 ? String(i.path[0]) : 'body'))),
    ]
    throw new DomainError('validation', '원칙 본문 오류', {
      errors: fields.map((field) => ({ field, message: messageOf(field) })),
    })
  }
  const body = result.data
  return { ...body, scope: normalizeScope(body.scope) }
}

function messageOf(field: string): string {
  if (field === 'scope') return '적용 범위는 전사 공통 또는 사업부문 1개 이상입니다'
  if (field === 'body') return '알 수 없는 항목이 있습니다'
  return `${FIELD_MAX.toLocaleString('ko-KR')}자 이하로 입력하세요`
}

export function requireComplete(name: string, body: PrincipleBody): void {
  const errors: { field: string; message: string }[] = []
  const trimmed = name.trim()
  if (trimmed.length < 1 || trimmed.length > NAME_MAX)
    errors.push({ field: 'name', message: `이름은 1~${NAME_MAX}자입니다` })
  for (const field of PRINCIPLE_FIELDS)
    if (body[field].trim().length === 0) errors.push({ field, message: '검토 요청 전에 채워야 합니다' })
  if (errors.length > 0) throw new DomainError('validation', '필수 항목 누락', { errors })
}

export function summaryOf(statement: string): string {
  const first = statement.trim().split(/\n\s*\n/)[0] ?? ''
  return stripMarkdown(first).slice(0, SUMMARY_MAX)
}

export function plainTextOf(body: PrincipleBody): string {
  return PRINCIPLE_FIELDS.map((f) => stripMarkdown(body[f]))
    .filter(Boolean)
    .join(' ')
}

export const V2_LIMITS = {
  statement: 300,
  problem: 1000,
  item: 300,
  items: 12,
  conditions: 1000,
  process: 500,
  impact: 600,
} as const

export const V2_LIST_FIELDS = ['benefits', 'dos', 'donts', 'checks'] as const

/** 목록 항목: 앞뒤 공백을 지우고 빈 항목은 버린다 */
const itemList = z
  .array(z.string().max(V2_LIMITS.item))
  .max(V2_LIMITS.items)
  .transform((items) => items.map((i) => i.trim()).filter(Boolean))

const cell = (max: number) =>
  z
    .string()
    .max(max)
    .transform((v) => v.trim())

const titledRows = z
  .array(z.object({ title: cell(RESPONSE_LIMITS.title), detail: cell(RESPONSE_LIMITS.detail) }).strict())
  .max(RESPONSE_LIMITS.rows)
  .transform((items) => items.filter((r) => r.title || r.detail))

const riskRows = z
  .array(z.object({ risk: cell(RESPONSE_LIMITS.title), mitigation: cell(RESPONSE_LIMITS.detail) }).strict())
  .max(RESPONSE_LIMITS.rows)
  .transform((items) => items.filter((r) => r.risk || r.mitigation))

/** 요구사항 원칙의 대응 전략(061). 다른 원칙은 늘 빈 것 */
const responseSchema = z
  .object({
    goal: cell(RESPONSE_LIMITS.goal),
    strategies: titledRows,
    tasks: titledRows,
    risks: riskRows,
  })
  .strict()

export type RequirementResponse = z.infer<typeof responseSchema>

export function emptyResponse(): RequirementResponse {
  return { goal: '', strategies: [], tasks: [], risks: [] }
}

export function hasResponse(r: RequirementResponse): boolean {
  return Boolean(r.goal) || r.strategies.length + r.tasks.length + r.risks.length > 0
}

const bodyV2Schema = z
  .object({
    statement: z.string().max(V2_LIMITS.statement),
    problem: z.string().max(V2_LIMITS.problem),
    benefits: itemList,
    dos: itemList,
    donts: itemList,
    checks: itemList,
    exceptions: z
      .object({
        conditions: z.string().max(V2_LIMITS.conditions),
        process: z.string().max(V2_LIMITS.process),
      })
      .strict(),
    impacts: z
      .object({
        organization: z.string().max(V2_LIMITS.impact),
        technology: z.string().max(V2_LIMITS.impact),
        cost: z.string().max(V2_LIMITS.impact),
      })
      .strict(),
    response: responseSchema.optional(),
    scope: scopeSchema,
  })
  .strict()

export type PrincipleBodyV2 = z.infer<typeof bodyV2Schema>
export type AnyPrincipleBody =
  | { schema: typeof PRINCIPLE_SCHEMA_V1; body: PrincipleBody }
  | { schema: typeof PRINCIPLE_SCHEMA; body: PrincipleBodyV2 }

export function emptyBodyV2(scope: PrincipleScope): PrincipleBodyV2 {
  return {
    statement: '',
    problem: '',
    benefits: [],
    dos: [],
    donts: [],
    checks: [],
    exceptions: { conditions: '', process: '' },
    impacts: { organization: '', technology: '', cost: '' },
    scope,
  }
}

/** 요구사항 원칙이 아니면 대응 전략을 비운다(061) — 이름·범위가 바뀌어 요구사항 원칙이 아니게 된 경우 */
export function fitResponse(name: string, body: PrincipleBodyV2): PrincipleBodyV2 {
  const { response, ...rest } = body
  return response && hasResponse(response) && isRequirementPrinciple(name, body.scope.kind)
    ? { ...rest, response }
    : rest
}

/** 본문의 대응 전략. 없으면 빈 것 */
export function responseOf(body: Pick<PrincipleBodyV2, 'response'>): RequirementResponse {
  return body.response ?? emptyResponse()
}

export { isRequirementPrinciple }

export function parseBodyV2(raw: unknown): PrincipleBodyV2 {
  const result = bodyV2Schema.safeParse(raw)
  if (!result.success) {
    const fields = [
      ...new Set(result.error.issues.map((i) => (i.path.length > 0 ? String(i.path[0]) : 'body'))),
    ]
    throw new DomainError('validation', '원칙 본문 오류', {
      errors: fields.map((field) => ({ field, message: messageOfV2(field) })),
    })
  }
  const body = result.data
  return { ...body, scope: normalizeScope(body.scope) }
}

function messageOfV2(field: string): string {
  if (field === 'scope') return '적용 범위는 전사 공통 또는 사업부문 1개 이상입니다'
  if (field === 'body') return '알 수 없는 항목이 있습니다'
  if (field === 'response')
    return `대응 전략: 목표 ${RESPONSE_LIMITS.goal}자, 행은 ${RESPONSE_LIMITS.rows}개까지, 제목 ${RESPONSE_LIMITS.title}자·설명 ${RESPONSE_LIMITS.detail}자 이하입니다`
  if ((V2_LIST_FIELDS as readonly string[]).includes(field))
    return `항목은 ${V2_LIMITS.items}개까지, 항목마다 ${V2_LIMITS.item}자 이하입니다`
  const max = (V2_LIMITS as Record<string, number>)[field]
  return max ? `${max.toLocaleString('ko-KR')}자 이하로 입력하세요` : '형식이 맞지 않습니다'
}

/** 판에 맞게 읽는다(버전의 body_schema) */
export function parseAnyBody(schema: string, raw: unknown): AnyPrincipleBody {
  return schema === PRINCIPLE_SCHEMA
    ? { schema: PRINCIPLE_SCHEMA, body: parseBodyV2(raw) }
    : { schema: PRINCIPLE_SCHEMA_V1, body: parseBody(raw) }
}

/** 검토 요청 전 필수 구역(010 FR-002) */
export function requireCompleteV2(name: string, body: PrincipleBodyV2): void {
  const errors: { field: string; message: string }[] = []
  const trimmed = name.trim()
  if (trimmed.length < 1 || trimmed.length > NAME_MAX)
    errors.push({ field: 'name', message: `이름은 1~${NAME_MAX}자입니다` })
  // 요구사항 원칙(062): 요구사항 문장과 세부 요구사항 1개 이상만. 출처·질문·대응 전략은 선택
  if (isRequirementPrinciple(trimmed, body.scope.kind)) {
    if (!body.statement.trim()) errors.push({ field: 'statement', message: '요구사항 문장을 채워야 합니다' })
    if (body.dos.length === 0)
      errors.push({ field: 'dos', message: '세부 요구사항을 1개 이상 넣어야 합니다' })
    if (errors.length > 0) throw new DomainError('validation', '필수 항목 누락', { errors })
    return
  }
  if (!body.statement.trim()) errors.push({ field: 'statement', message: '원칙 문장을 채워야 합니다' })
  if (!body.problem.trim()) errors.push({ field: 'problem', message: '해결하는 문제를 채워야 합니다' })
  for (const [field, label] of [
    ['benefits', '기대 효과'],
    ['dos', '이렇게 한다'],
    ['checks', '준수 확인 질문'],
  ] as const)
    if (body[field].length === 0) errors.push({ field, message: `${label}를 1개 이상 넣어야 합니다` })
  const { organization, technology, cost } = body.impacts
  if (![organization, technology, cost].some((v) => v.trim()))
    errors.push({ field: 'impacts', message: '영향(조직·기술·비용) 중 하나 이상을 채워야 합니다' })
  if (errors.length > 0) throw new DomainError('validation', '필수 항목 누락', { errors })
}

/** 기존 판의 새 버전: 내용을 옮긴 실행형 초안(010 data-model @1 → @2) */
export function fromV1(v1: PrincipleBody): PrincipleBodyV2 {
  const firstParagraph = v1.statement.trim().split(/\n\s*\n/)[0] ?? ''
  const dos = v1.implications
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*+•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
    .slice(0, V2_LIMITS.items)
    .map((line) => line.slice(0, V2_LIMITS.item))
  return {
    ...emptyBodyV2(v1.scope),
    statement: stripMarkdown(firstParagraph).slice(0, V2_LIMITS.statement),
    problem: stripMarkdown(v1.rationale).slice(0, V2_LIMITS.problem),
    dos,
  }
}

export function plainTextOfAny(body: AnyPrincipleBody): string {
  if (body.schema === PRINCIPLE_SCHEMA_V1) return plainTextOf(body.body)
  const b = body.body
  return [
    b.statement,
    b.problem,
    ...b.benefits,
    ...b.dos,
    ...b.donts,
    ...b.checks,
    b.exceptions.conditions,
    b.exceptions.process,
    b.impacts.organization,
    b.impacts.technology,
    b.impacts.cost,
    ...responseText(responseOf(b)),
  ]
    .map((t) => t.trim())
    .filter(Boolean)
    .join(' ')
}

function responseText(r: RequirementResponse): string[] {
  return [
    r.goal,
    ...r.strategies.flatMap((x) => [x.title, x.detail]),
    ...r.tasks.flatMap((x) => [x.title, x.detail]),
    ...r.risks.flatMap((x) => [x.risk, x.mitigation]),
  ]
}

export function summaryOfAny(body: AnyPrincipleBody): string {
  return summaryOf(body.body.statement)
}

const scopeOnly = z.object({ scope: scopeSchema })

/** 판과 상관없이 적용 범위만 읽는다(두 판 모두 scope가 같다) — 검토 프로필·부문 동기화용 */
export function parseScope(raw: unknown): PrincipleScope {
  const result = scopeOnly.safeParse(raw)
  if (!result.success)
    throw new DomainError('validation', '원칙 본문 오류', {
      errors: [{ field: 'scope', message: messageOf('scope') }],
    })
  return result.data.scope
}

/** 다른 모듈이 원칙 범위를 판정할 때 쓴다. 읽을 수 없는 본문은 범위가 없는 것으로 본다(덮지 않음) */
export function scopeOrNull(raw: unknown): PrincipleScope | null {
  const result = scopeOnly.safeParse(raw)
  return result.success ? result.data.scope : null
}

export { NAME_MAX }
