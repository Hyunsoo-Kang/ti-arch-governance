import { CommentThread } from '@/features/comments/comment-thread'
import { notFound, redirect } from 'next/navigation'
import { ReviewHeroActions } from '@/features/reviews/detail/hero-actions'
import { ReviewDetailView } from '@/features/reviews/detail/review-detail-view'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../../../admin/admin-heading'
import { getMe } from '../../../../me'
import { routes } from '@/shared/lib/routes'

/** `REV-…@vN` 인용이 가리키는 그 버전 */
export default async function ReviewVersionPage({
  params,
}: {
  params: Promise<{ code: string; versionNo: string }>
}) {
  const [{ code, versionNo: raw }, api, me] = await Promise.all([params, serverApi(), getMe()])
  const versionNo = Number(raw)
  if (!Number.isInteger(versionNo) || versionNo < 1) notFound()
  const { data: detail } = await api.GET('/api/v1/reviews/{code}', { params: { path: { code } } })
  if (!detail) notFound()
  if (detail.kind === 'progress') redirect(routes.reviews.detail(code))
  const { data: version } = await api.GET('/api/v1/reviews/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  return (
    <main>
      <AdminHeading
        eyebrow={`${code}@v${versionNo}`}
        image={HERO.reviewDetail}
        title={version.title}
        lead={`${detail.system.name} · ${detail.cycle.label ?? detail.cycle.name} · ${detail.gate.name}`}
        action={<ReviewHeroActions detail={detail} versionNo={versionNo} />}
      />
      <ReviewDetailView
        detail={detail}
        version={version}
        meId={me.id}
        comments={(props) => <CommentThread {...props} />}
      />
    </main>
  )
}
