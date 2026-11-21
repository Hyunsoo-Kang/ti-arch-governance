import { PrintLayout } from '@/features/principles/print-layout'
import { serverApi } from '@/shared/lib/api/server'

const DIVISIONS = new Set(['FIN', 'AIR', 'LOG', 'MOB'])

export default async function CatalogPrintPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [query, { data: divisions }] = await Promise.all([
    searchParams,
    (await serverApi()).GET('/api/v1/divisions'),
  ])
  const raw = query['division']
  const value = Array.isArray(raw) ? raw[0] : raw
  const division = value && DIVISIONS.has(value) ? (value as 'FIN' | 'AIR' | 'LOG' | 'MOB') : undefined
  return (
    <PrintLayout
      {...(division ? { division } : {})}
      divisionNames={Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))}
    />
  )
}
