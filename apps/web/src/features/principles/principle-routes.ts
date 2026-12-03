import { routes, withQuery } from '@/shared/lib/routes'

export const principleRoutes = {
  ...routes.principles,
  listOf: (query: Record<string, string | undefined>) => withQuery(routes.principles.list(), query),
  catalogOf: (query: { division?: string | undefined; p?: string | undefined }) =>
    withQuery(routes.principles.catalog(), query),
  catalogOrder: () => '/principles/catalog/order',
  catalogPrint: (division?: string) => withQuery('/principles/catalog/print', { division }),
  edit: (code: string, versionNo?: number) =>
    versionNo === undefined ? `/principles/${code}/edit` : `/principles/${code}/edit?v=${versionNo}`,
  compare: (code: string, pair?: { a: number; b: number }) =>
    withQuery(`/principles/${code}/compare`, { a: pair?.a, b: pair?.b }),
  print: (code: string) => `/principles/${code}/print`,
}
