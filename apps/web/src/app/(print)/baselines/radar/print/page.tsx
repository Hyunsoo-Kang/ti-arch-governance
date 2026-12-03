import { BaselinePrint } from '@/features/baselines/baseline-print'
import { serverApi } from '@/shared/lib/api/server'
import { firstParam } from '@/shared/lib/search-params'
import { AREAS, type Area } from '@/shared/lib/areas'
import { isScopeCode } from '@/shared/lib/divisions'

export default async function RadarPrintPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [query, { data: divisions }] = await Promise.all([
    searchParams,
    (await serverApi()).GET('/api/v1/divisions'),
  ])
  const area = firstParam(query['area'])
  const division = firstParam(query['division'])
  return (
    <BaselinePrint
      target={{
        kind: 'radar',
        ...(AREAS.includes(area as Area) ? { area: area as Area } : {}),
        ...(isScopeCode(division) ? { division } : {}),
      }}
      divisionNames={Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))}
    />
  )
}
