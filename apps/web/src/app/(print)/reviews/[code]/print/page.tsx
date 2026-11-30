import { ReviewPrint } from '@/features/reviews/review-print'

export default async function ReviewPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query] = await Promise.all([params, searchParams])
  const requested = Number(Array.isArray(query['v']) ? query['v'][0] : query['v'])
  const versionNo = Number.isInteger(requested) && requested > 0 ? requested : null
  return <ReviewPrint code={code} versionNo={versionNo} />
}
