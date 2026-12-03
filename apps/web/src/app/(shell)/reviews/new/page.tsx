import { getTranslations } from 'next-intl/server'
import { NewReviewForm } from '@/features/reviews/new-review/new-review-form'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { adrOptions } from '../../adrs/adr-options'

export default async function NewReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const api = await serverApi()
  const [{ me, systemDivisions }, { data: gates }, query, t] = await Promise.all([
    adrOptions(),
    api.GET('/api/v1/review-gates'),
    searchParams,
    getTranslations('reviews.new'),
  ])
  if (!me.permissions.includes('review.create')) return <AdminForbidden message={t('forbidden')} />
  const systemId = typeof query['systemId'] === 'string' ? query['systemId'] : null
  const systemName = typeof query['systemName'] === 'string' ? query['systemName'] : null
  const project =
    typeof query['project'] === 'string' && /^[A-Z]+\/[A-Z0-9-]+$/.test(query['project'])
      ? query['project']
      : null
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.reviewNew} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        <NewReviewForm
          gates={(gates ?? [])
            .filter((g) => g.active)
            .map((g) => ({
              id: g.id,
              name: g.name,
              description: g.description,
              skippable: g.skippable,
              checklistVersionNo: g.checklistVersionNo,
              approvalLineVersionNo: g.approvalLineVersionNo,
            }))}
          systemDivisions={systemDivisions}
          initialSystem={systemId && systemName ? { id: systemId, name: systemName } : null}
          initialProject={project}
          tips={t.raw('tips') as string[]}
        />
      </div>
    </main>
  )
}
