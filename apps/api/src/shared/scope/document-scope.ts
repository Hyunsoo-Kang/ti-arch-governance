import { z } from 'zod'
import { DIVISION_CODES, type DivisionCode } from '../authz/subject.js'

const DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON') as [DivisionCode, ...DivisionCode[]]

/** 원칙·기준선·ADR 본문의 적용 범위: 전사 공통 또는 사업부문 1개 이상 */
export const scopeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('common') }).strict(),
  z.object({ kind: z.literal('divisions'), codes: z.array(z.enum(DIVISIONS)).min(1) }).strict(),
])
export type DocumentScope = z.infer<typeof scopeSchema>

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
