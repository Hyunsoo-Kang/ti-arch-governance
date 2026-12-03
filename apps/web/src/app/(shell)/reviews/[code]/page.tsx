import { ProvenanceNote } from '@/features/advisor/provenance-note'
import { CommentThread } from '@/features/comments/comment-thread'
import { notFound } from 'next/navigation'
import { ReviewHeroActions } from '@/features/reviews/detail/hero-actions'
import { ReviewDetailView } from '@/features/reviews/detail/review-detail-view'
import { ReviewProgressView } from '@/features/reviews/review-progress-view'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { getMe } from '../../me'

/** 승인본(없으면 최신). 영업은 진행 화면 */
export default async function ReviewPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, api, me] = await Promise.all([params, serverApi(), getMe()])
  const { data: detail } = await api.GET('/api/v1/reviews/{code}', { params: { path: { code } } })
  if (!detail) notFound()
  const lead = `${detail.system.name} · ${detail.cycle.label ?? detail.cycle.name} · ${detail.gate.name}`
  const version = detail.kind === 'detail' ? detail.version : undefined
  return (
    <main>
      <AdminHeading
        eyebrow={`${detail.code}@v${version?.versionNo ?? detail.versionNo}`}
        image={HERO.reviewDetail}
        title={version?.title ?? detail.title}
        lead={lead}
        action={version ? <ReviewHeroActions detail={detail} versionNo={version.versionNo} /> : null}
      />
      {version ? (
        <div className="px-4 sm:px-6 lg:px-8">
          <ProvenanceNote code={detail.code} versionNo={version.versionNo} />
        </div>
      ) : null}
      {version ? (
        <ReviewDetailView
          detail={detail}
          version={version}
          meId={me.id}
          comments={(props) => <CommentThread {...props} />}
        />
      ) : (
        <ReviewProgressView detail={detail} />
      )}
    </main>
  )
}
