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

export function scopeLabelOf(
  scope: { kind: string; codes?: string[] },
  divisionNames: Record<string, string>,
  commonLabel: string,
  separator = ' · ',
): string {
  return scope.kind === 'common'
    ? commonLabel
    : (scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(separator)
}
