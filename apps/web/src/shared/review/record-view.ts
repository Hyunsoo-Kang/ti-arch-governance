export function requestedVersionNo(raw: unknown, versions: { versionNo: number }[]): number | null {
  const n = Number(raw)
  return Number.isInteger(n) && versions.some((v) => v.versionNo === n) ? n : null
}

export function scopeLabelOf(
  scope: { kind: string; codes?: string[] },
  divisionNames: Record<string, string>,
  commonLabel: string,
): string {
  return scope.kind === 'common'
    ? commonLabel
    : (scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(' · ')
}
