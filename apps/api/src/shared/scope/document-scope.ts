import { z } from 'zod'
import { DIVISION_CODES, type DivisionCode } from '../authz/subject.js'
import { invalidField } from '../errors/domain-error.js'

const DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON') as [DivisionCode, ...DivisionCode[]]

/** 원칙·기준선·ADR 본문의 적용 범위: 전사 공통 또는 사업부문 1개 이상 */
export const scopeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('common') }).strict(),
  z.object({ kind: z.literal('divisions'), codes: z.array(z.enum(DIVISIONS)).min(1) }).strict(),
])
export type DocumentScope = z.infer<typeof scopeSchema>

/** 같은 범위가 늘 같은 모양으로 저장·비교되게 부문 코드를 중복 없이 정렬한다 */
export function normalizeScope(scope: DocumentScope): DocumentScope {
  return scope.kind === 'divisions' ? { kind: 'divisions', codes: [...new Set(scope.codes)].sort() } : scope
}

/** 입력 범위를 검사해 정규화한다. 원칙·기준선·ADR 작성 화면이 같은 오류 문구를 받는다 */
export function checkScope(scope: unknown): DocumentScope {
  const parsed = scopeSchema.safeParse(scope)
  if (!parsed.success) throw invalidField('scope', '적용 범위는 전사 공통 또는 사업부문 1개 이상입니다')
  return normalizeScope(parsed.data)
}

export function scopeDivisions(scope: DocumentScope): DivisionCode[] {
  return scope.kind === 'common' ? ['COMMON'] : [...scope.codes]
}

export function scopeFrom(codes: readonly DivisionCode[]): DocumentScope {
  return codes.includes('COMMON') || codes.length === 0
    ? { kind: 'common' }
    : { kind: 'divisions', codes: [...new Set(codes)].sort() }
}

/** 산출물 부문 = 승인본·열린 초안 범위의 합집합. 전사 공통이 섞이면 전사 공통만 남겨 승인본이 계속 모두에게 보이게 한다(ADR-0019) */
export function unionDivisions(scopes: readonly DocumentScope[]): DivisionCode[] {
  const union = [...new Set(scopes.flatMap(scopeDivisions))]
  return union.includes('COMMON') || union.length === 0 ? ['COMMON'] : union
}
