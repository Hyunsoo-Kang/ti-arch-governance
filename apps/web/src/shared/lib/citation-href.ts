import { routes } from './routes'

/** 인용 `CODE@vN [항목]` → 그 버전 화면 주소 */
export function citationHref(ref: string): string | null {
  const match = /^((PRN|BSL|ADR|REV|CMP)[A-Z0-9-]*)@v(\d+)/.exec(ref)
  if (!match) return null
  const [, code = '', type, n = ''] = match
  switch (type) {
    case 'PRN':
      return routes.principles.version(code, n)
    case 'BSL':
      return routes.baselines.version(code, n)
    case 'ADR':
      return routes.adrs.detail(code, n)
    case 'REV':
      return routes.reviews.version(code, n)
    case 'CMP':
      return routes.compliance.version(code, n)
    default:
      return null
  }
}
