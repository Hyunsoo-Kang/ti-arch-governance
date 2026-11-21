import { notFound } from 'next/navigation'
import { PrincipleEditor } from '@/features/principles/principle-editor'
import { serverApi } from '@/shared/lib/api/server'
import { principleOptions } from '../../principle-options'

export default async function EditPrinciplePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, { writable, divisions }] = await Promise.all([
    params,
    searchParams,
    principleOptions(),
  ])
  const api = await serverApi()
  const { data: artifact } = await api.GET('/api/v1/artifacts/{code}', { params: { path: { code } } })
  if (!artifact || artifact.type !== 'PRN') notFound()
  const requested = Number(query['v'])
  const versionNo = Number.isInteger(requested) && requested > 0 ? requested : artifact.latestVersionNo
  const { data: version } = await api.GET('/api/v1/principles/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  return (
    <main className="px-4 pt-6 pb-16 sm:px-6 lg:px-8">
      <PrincipleEditor
        key={`${code}@${versionNo}`}
        initial={version}
        divisions={divisions}
        writable={writable.get(version.area) ?? { common: false, divisions: [] }}
      />
    </main>
  )
}
