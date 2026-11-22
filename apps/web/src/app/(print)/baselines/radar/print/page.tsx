import { BaselinePrint } from '@/features/baselines/baseline-print'
import { serverApi } from '@/shared/lib/api/server'

const AREAS = new Set(['AA', 'TA', 'DA'])
const DIVISIONS = new Set(['FIN', 'AIR', 'LOG', 'MOB'])
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export default async function RadarPrintPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [query, { data: divisions }] = await Promise.all([
    searchParams,
    (await serverApi()).GET('/api/v1/divisions'),
  ])
  const area = one(query['area'])
  const division = one(query['division'])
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
