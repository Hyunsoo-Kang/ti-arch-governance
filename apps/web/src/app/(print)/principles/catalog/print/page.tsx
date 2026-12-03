import { isScopeCode } from '@/features/principles/principle-filters'
import { PrintLayout } from '@/features/principles/print-layout'
import { serverApi } from '@/shared/lib/api/server'
import { firstParam } from '@/shared/lib/search-params'

export default async function CatalogPrintPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [query, { data: divisions }] = await Promise.all([
    searchParams,
    (await serverApi()).GET('/api/v1/divisions'),
  ])
  const value = firstParam(query['division'])
  const division = isScopeCode(value) ? value : undefined
  return (
    <PrintLayout
      {...(division ? { division } : {})}
      divisionNames={Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))}
    />
  )
}
