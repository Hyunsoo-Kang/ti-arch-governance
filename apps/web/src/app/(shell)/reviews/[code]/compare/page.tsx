import { notFound, redirect } from 'next/navigation'
import { ReviewCompare } from '@/features/reviews/compare/review-compare'
import { pickVersions } from '@/features/reviews/compare/compare-versions'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'

export default async function ReviewComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, api] = await Promise.all([params, searchParams, serverApi()])
  const { data: detail } = await api.GET('/api/v1/reviews/{code}', { params: { path: { code } } })
  if (!detail) notFound()
  if (detail.kind === 'progress' || !detail.versions) redirect(routes.reviews.detail(code))
  const numbers = detail.versions.map((v) => v.versionNo)
  const { a, b } = pickVersions(numbers, query)
  const [{ data: diff }, { data: right }] = await Promise.all([
    api.GET('/api/v1/reviews/{code}/compare', { params: { path: { code }, query: { from: a, to: b } } }),
    api.GET('/api/v1/reviews/{code}/versions/{versionNo}', { params: { path: { code, versionNo: b } } }),
  ])
  if (!diff || !right) notFound()
  return (
    <ReviewCompare code={code} title={detail.title} numbers={numbers} a={a} b={b} diff={diff} right={right} />
  )
}
