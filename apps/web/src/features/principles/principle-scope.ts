interface ScopeView {
  kind: 'common' | 'divisions'
  codes?: string[]
}

export function scopeText(
  scope: ScopeView,
  names: Record<string, string>,
  commonLabel: string,
  separator = ' · ',
): string {
  if (scope.kind === 'common') return commonLabel
  return (scope.codes ?? []).map((c) => names[c] ?? c).join(separator)
}
