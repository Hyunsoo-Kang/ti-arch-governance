import { z } from 'zod'
import { DIVISION_CODES, type DivisionCode } from '../authz/subject.js'
import { invalidField } from '../errors/domain-error.js'

const DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON') as [DivisionCode, ...DivisionCode[]]

/**
 * 원칙·기준선·ADR 본문의 적용 범위: 전사 공통, 사업부문 1개 이상, 고객사 1개 이상(053).
 * 고객사 범위는 고객사들의 부문(codes)을 함께 저장한다. 고객사는 부문을 옮기지 않으므로 codes는 늘 맞고,
 * 읽기 권한·목록·검색은 부문 범위와 같은 규칙(codes)을 그대로 쓴다. 판정에서만 고객사(ids)를 맞춘다
 */
export const scopeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('common') }).strict(),
  z.object({ kind: z.literal('divisions'), codes: z.array(z.enum(DIVISIONS)).min(1) }).strict(),
  z
    .object({
      kind: z.literal('clients'),
      ids: z.array(z.uuid()).min(1),
      codes: z.array(z.enum(DIVISIONS)).min(1),
    })
    .strict(),
])
export type DocumentScope = z.infer<typeof scopeSchema>
export type ClientScope = Extract<DocumentScope, { kind: 'clients' }>

/** 같은 범위가 늘 같은 모양으로 저장·비교되게 코드·id를 중복 없이 정렬한다 */
export function normalizeScope(scope: DocumentScope): DocumentScope {
  if (scope.kind === 'divisions') return { kind: 'divisions', codes: [...new Set(scope.codes)].sort() }
  if (scope.kind === 'clients')
    return { kind: 'clients', ids: [...new Set(scope.ids)].sort(), codes: [...new Set(scope.codes)].sort() }
  return scope
}

/** 입력 범위를 검사해 정규화한다. 원칙·기준선·ADR 작성 화면이 같은 오류 문구를 받는다 */
export function checkScope(scope: unknown): DocumentScope {
  const parsed = scopeSchema.safeParse(scope)
  if (!parsed.success)
    throw invalidField('scope', '적용 범위는 전사 공통, 사업부문 1개 이상, 고객사 1개 이상 중 하나입니다')
  return normalizeScope(parsed.data)
}

export function scopeDivisions(scope: DocumentScope): DivisionCode[] {
  return scope.kind === 'common' ? ['COMMON'] : [...scope.codes]
}

/** 고객사 범위의 고객사 id. 다른 범위는 빈 목록 */
export function scopeClients(scope: DocumentScope): string[] {
  return scope.kind === 'clients' ? [...scope.ids] : []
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

/** 산출물 고객사 = 승인본·열린 초안 중 고객사 범위인 것들의 고객사 합집합(목록의 고객사 필터용) */
export function unionClients(scopes: readonly DocumentScope[]): string[] {
  return [...new Set(scopes.flatMap(scopeClients))].sort()
}

/** 판정 맥락: 판정 대상(프로젝트·시스템·ADR·요청)의 부문과 고객사 */
export interface ScopeContext {
  divisions: readonly DivisionCode[]
  clientIds: readonly string[]
}

/**
 * 판정 맥락에 이 범위가 적용되는가(053): 전사 공통은 늘, 부문 범위는 그 부문이면,
 * 고객사 범위는 맥락 고객사가 들어 있을 때만. 다른 고객사의 규칙은 같은 부문이어도 적용하지 않는다
 */
export function scopeApplies(scope: DocumentScope, context: ScopeContext): boolean {
  if (scope.kind === 'common') return true
  if (scope.kind === 'divisions') return scope.codes.some((c) => context.divisions.includes(c))
  return scope.ids.some((id) => context.clientIds.includes(id))
}

/** 같은 기술에 겹칠 때 좁은 범위가 이긴다: 고객사(2) > 부문(1) > 전사 공통(0) */
export function scopeRank(scope: DocumentScope): number {
  return scope.kind === 'clients' ? 2 : scope.kind === 'divisions' ? 1 : 0
}

/**
 * 원칙 범위가 기준선 범위를 덮는가(FR-008, 053): 전사 공통 원칙은 늘 덮는다.
 * 부문 기준선은 그 부문을 모두 포함한 부문 원칙만, 고객사 기준선은 그 부문들을 모두 포함한 부문 원칙이나
 * 그 고객사를 모두 포함한 고객사 원칙이 덮는다. 고객사 원칙은 부문·전사 공통 기준선의 근거가 되지 못한다
 */
export function scopeCovers(principle: DocumentScope, baseline: DocumentScope): boolean {
  if (principle.kind === 'common') return true
  if (baseline.kind === 'common') return false
  if (principle.kind === 'divisions') return baseline.codes.every((d) => principle.codes.includes(d))
  return baseline.kind === 'clients' && baseline.ids.every((id) => principle.ids.includes(id))
}

/**
 * 기반 기준선이 될 수 있는 범위인가(FR-010a, 053): 부문 기준선은 전사 공통만,
 * 고객사 기준선은 전사 공통이나 그 고객사 부문을 모두 포함한 부문 기준선을 기반으로 둔다
 */
export function canBeBase(base: DocumentScope, own: DocumentScope): boolean {
  if (own.kind === 'common') return false
  if (base.kind === 'common') return true
  return own.kind === 'clients' && base.kind === 'divisions' && own.codes.every((d) => base.codes.includes(d))
}

/** 목록 한 줄의 범위(산출물 부문·고객사 표에서, 053). 고객사가 있으면 고객사 범위 */
export function listScope(divisions: readonly DivisionCode[], clientIds: readonly string[]): DocumentScope {
  if (clientIds.length === 0) return scopeFrom(divisions)
  const codes = divisions.filter((d) => d !== 'COMMON')
  return codes.length > 0
    ? { kind: 'clients', ids: [...clientIds].sort(), codes: [...codes].sort() }
    : scopeFrom(divisions)
}
