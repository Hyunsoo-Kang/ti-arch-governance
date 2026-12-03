import type { Schemas } from '@tig/api-client'
import { routes, withQuery } from '@/shared/lib/routes'

type Citation = Schemas['CitationDto']

export function groundHref(g: Pick<Citation, 'code' | 'versionNo'>): string {
  if (g.code.startsWith('PRN-')) return routes.principles.detail(g.code, g.versionNo)
  if (g.code.startsWith('BSL-')) return routes.baselines.detail(g.code, g.versionNo)
  if (g.code.startsWith('ADR-')) return routes.adrs.detail(g.code, g.versionNo)
  return withQuery(routes.reviews.detail(g.code), { v: g.versionNo })
}
