import { notFound } from 'next/navigation'
import { BaselinePrint } from '@/features/baselines/baseline-print'
import { serverApi } from '@/shared/lib/api/server'
import { firstParam } from '@/shared/lib/search-params'

export default async function BaselinePrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query] = await Promise.all([params, searchParams])
  const api = await serverApi()
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/baselines/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!detail) notFound()
  const requested = Number(firstParam(query['v']))
  const versionNo = Number.isInteger(requested) && requested > 0 ? requested : detail.current.versionNo
  return (
    <BaselinePrint
      target={{ kind: 'baseline', code, versionNo }}
      divisionNames={Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))}
    />
  )
}
