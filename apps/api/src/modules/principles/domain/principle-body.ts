import { z } from 'zod'
import { DIVISION_CODES, type DivisionCode } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

export const PRINCIPLE_SCHEMA = 'principle@1'
export const NAME_MAX = 120
const FIELD_MAX = 10_000
const SUMMARY_MAX = 1000
export const PRINCIPLE_FIELDS = ['statement', 'rationale', 'implications'] as const
export type PrincipleField = (typeof PRINCIPLE_FIELDS)[number]

const DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON') as [DivisionCode, ...DivisionCode[]]

const scopeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('common') }).strict(),
  z.object({ kind: z.literal('divisions'), codes: z.array(z.enum(DIVISIONS)).min(1) }).strict(),
])

const bodySchema = z
  .object({
    statement: z.string().max(FIELD_MAX),
    rationale: z.string().max(FIELD_MAX),
    implications: z.string().max(FIELD_MAX),
    scope: scopeSchema,
  })
  .strict()

export type PrincipleScope = z.infer<typeof scopeSchema>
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
  return body.scope.kind === 'divisions'
    ? { ...body, scope: { kind: 'divisions', codes: [...new Set(body.scope.codes)].sort() } }
    : body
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

export function scopeDivisions(scope: PrincipleScope): DivisionCode[] {
  return scope.kind === 'common' ? ['COMMON'] : [...scope.codes]
}

export function scopeFrom(codes: readonly DivisionCode[]): PrincipleScope {
  return codes.includes('COMMON')
    ? { kind: 'common' }
    : { kind: 'divisions', codes: [...new Set(codes)].sort() }
}

export function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/^\|?[\s:-]*\|[\s|:-]*$/gm, ' ')
    .replace(/[*_~`|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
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
