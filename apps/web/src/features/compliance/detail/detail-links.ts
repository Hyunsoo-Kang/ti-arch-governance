import type { Schemas } from '@tig/api-client'
import { routes } from '@/shared/lib/routes'

type Ground = Pick<Schemas['CmpGroundDto'], 'code' | 'versionNo'>

export function groundHref({ code, versionNo }: Ground): string {
  if (code.startsWith('PRN-')) return routes.principles.detail(code, versionNo)
  if (code.startsWith('BSL-')) return routes.baselines.detail(code, versionNo)
  if (code.startsWith('ADR-')) return routes.adrs.detail(code, versionNo)
  if (code.startsWith('REV-')) return `${routes.reviews.detail(code)}?v=${versionNo}`
  return `${routes.compliance.detail(code)}?v=${versionNo}`
}

export function adrHref(citation: string): string | null {
  const m = /^(ADR-\d+)@v(\d+)/.exec(citation.trim())
  return m?.[1] && m[2] ? routes.adrs.detail(m[1], m[2]) : null
}
