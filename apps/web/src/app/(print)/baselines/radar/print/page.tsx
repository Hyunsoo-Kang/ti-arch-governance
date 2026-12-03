import { BaselinePrint } from '@/features/baselines/baseline-print'
import { serverApi } from '@/shared/lib/api/server'
import { firstParam } from '@/shared/lib/search-params'

const AREAS = new Set(['AA', 'TA', 'DA'])
const DIVISIONS = new Set(['FIN', 'AIR', 'LOG', 'MOB'])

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
        ...(area && AREAS.has(area) ? { area: area as 'AA' | 'TA' | 'DA' } : {}),
        ...(division && DIVISIONS.has(division)
          ? { division: division as 'FIN' | 'AIR' | 'LOG' | 'MOB' }
          : {}),
      }}
      divisionNames={Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))}
    />
  )
}
