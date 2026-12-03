export function requestedVersionNo(raw: unknown, versions: { versionNo: number }[]): number | null {
  const n = Number(raw)
  return Number.isInteger(n) && versions.some((v) => v.versionNo === n) ? n : null
}
