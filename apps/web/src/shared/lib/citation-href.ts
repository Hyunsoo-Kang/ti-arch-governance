/** 인용 `CODE@vN [항목]` → 그 버전 화면 주소(007 FR-005) */
export function citationHref(ref: string): string | null {
  const match = /^((PRN|BSL|ADR|REV|CMP)[A-Z0-9-]*)@v(\d+)/.exec(ref)
  if (!match) return null
  const [, code, type, n] = match
  switch (type) {
    case 'PRN':
      return `/principles/${code}/v/${n}`
    case 'BSL':
      return `/baselines/${code}/v/${n}`
    case 'ADR':
      return `/adrs/${code}?v=${n}`
    case 'REV':
      return `/reviews/${code}/v/${n}`
    case 'CMP':
      return `/compliance/${code}/v/${n}`
    default:
      return null
  }
}
