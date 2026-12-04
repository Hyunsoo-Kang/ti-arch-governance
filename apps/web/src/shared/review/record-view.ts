/** 새 승인본에 밀려난 옛 버전을 보고 있으면 최신 승인 버전 번호, 아니면 null */
export function newerApprovedVersionNo(version: {
  versionNo: number
  status: string
  latestApprovedVersionNo: number | null
}): number | null {
  const latest = version.latestApprovedVersionNo
  return latest !== null && version.versionNo !== latest && version.status === 'superseded' ? latest : null
}

export function requestedVersionNo(raw: unknown, versions: { versionNo: number }[]): number | null {
  const n = Number(raw)
  return Number.isInteger(n) && versions.some((v) => v.versionNo === n) ? n : null
}
