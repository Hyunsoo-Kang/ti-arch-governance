import { parseCitation } from './artifact-code'
import { routes } from './routes'

/** 인용 `CODE@vN [항목]` → 그 버전 화면 주소 */
export function citationHref(ref: string): string | null {
  const citation = parseCitation(ref)
  if (!citation) return null
  const { code, versionNo: n } = citation
  switch (citation.type) {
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
  }
}
