import type { Schemas } from '@tig/api-client'

export type DivisionCode = Schemas['DivisionCode']
export type ScopeCode = NonNullable<Schemas['PrincipleScopeDto']['codes']>[number]

export const DIVISION_CODES = [
  'COMMON',
  'FIN',
  'AIR',
  'LOG',
  'MOB',
] as const satisfies readonly DivisionCode[]
export const SCOPE_CODES = ['FIN', 'AIR', 'LOG', 'MOB'] as const satisfies readonly ScopeCode[]

const oneOf =
  <T extends string>(values: readonly T[]) =>
  (value: string | null | undefined): value is T =>
    values.some((v) => v === value)

export const isDivisionCode = oneOf(DIVISION_CODES)
export const isScopeCode = oneOf(SCOPE_CODES)

/**
 * 범위 라벨. names는 부문 코드 → 이름에 고객사 id → 이름(053)을 더한 표다(clientNamesOf로 합친다).
 * 고객사 범위인데 이름을 모르면 고객사 부문 이름으로 보인다
 */
export function scopeLabelOf(
  scope: { kind: string; codes?: string[]; ids?: string[] },
  names: Record<string, string>,
  commonLabel: string,
  separator = ' · ',
): string {
  if (scope.kind === 'common') return commonLabel
  const known =
    scope.kind === 'clients' ? (scope.ids ?? []).flatMap((id) => (names[id] ? [names[id]] : [])) : []
  if (known.length > 0) return known.join(separator)
  return (scope.codes ?? []).map((c) => names[c] ?? c).join(separator)
}

/** 고객사 범위면 고객사 id들(053). 아니면 빈 배열 */
export const scopeClientIds = (scope: { kind: string; ids?: string[] }): string[] =>
  scope.kind === 'clients' ? (scope.ids ?? []) : []

/** 고객사 목록을 범위 라벨용 이름표(id → 이름)로 */
export const clientNamesOf = (clients: readonly { id: string; name: string }[] | undefined) =>
  Object.fromEntries((clients ?? []).map((c) => [c.id, c.name]))
