import { Pencil } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ResultBadge, ReviewStatusBadge } from '@/features/reviews/review-badges'
import { FindingsPanel } from '@/features/reviews/findings-panel'
import { ReviewApproval } from '@/features/reviews/review-approval'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { getMe } from '../../me'

/** 리뷰 상세(005 FR-032) — 결재 진행·결정·지적사항. 본문·응답·버전 이력 구역은 T053에서 더한다 */
export default async function ReviewPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, t, api, me] = await Promise.all([
    params,
    getTranslations('reviews.detail'),
    serverApi(),
    getMe(),
  ])
  const { data: detail } = await api.GET('/api/v1/reviews/{code}', { params: { path: { code } } })
  if (!detail) notFound()
  const editable = detail.kind === 'detail' && (detail.permissions?.edit ?? false)
  return (
    <main>
      <AdminHeading
        eyebrow={`${detail.code}@v${detail.versionNo}`}
        image={HERO.reviewDetail}
        title={detail.title}
        lead={`${detail.system.name} · ${detail.cycle.label ?? detail.cycle.name} · ${detail.gate.name}`}
        action={
          editable ? (
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
            >
              <Link href={`/reviews/${code}/edit`}>
                <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
                {t('edit')}
              </Link>
            </Button>
          ) : null
        }
      />
      <div className="flex flex-col gap-6 px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <ReviewStatusBadge status={detail.status} />
          {detail.result ? <ResultBadge result={detail.result} /> : null}
          {detail.needsReview ? (
            <span className="text-xs font-bold text-st-needs">{t('needsReview')}</span>
          ) : null}
        </div>
        <ReviewApproval detail={detail} />
        {detail.kind === 'detail' && detail.version ? (
          <FindingsPanel
            code={detail.code}
            systemId={detail.system.id}
            ownerId={detail.owner?.id ?? ''}
            meId={me.id}
            reviewerIds={detail.stages.flatMap((s) => (s.reviewer ? [s.reviewer.id] : []))}
            canAdd={detail.permissions?.addFinding ?? false}
            items={detail.version.checklist.items}
            technologies={detail.version.technologies}
          />
        ) : null}
        {detail.kind === 'progress' ? (
          <section className="rounded-2xl border bg-surface p-5">
            <h2 className="text-base font-black text-brand">{t('progressOnly')}</h2>
            <p className="mt-1 text-sm text-muted">{t('progressOnlyLead')}</p>
          </section>
        ) : null}
      </div>
    </main>
  )
}
