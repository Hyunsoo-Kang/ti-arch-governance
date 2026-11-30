import { getTranslations } from 'next-intl/server'
import { ReviewGatesAdmin } from '@/features/reviews/admin/review-gates-admin'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { getMe } from '../../me'
import { AdminForbidden, AdminHeading } from '../admin-heading'

export default async function ReviewGatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [me, t, query] = await Promise.all([getMe(), getTranslations('reviews.admin'), searchParams])
  const gate = query['gate']
  if (!me.permissions.includes('review.template.edit')) return <AdminForbidden message={t('forbidden')} />
  const { data: gates } = await (await serverApi()).GET('/api/v1/review-gates')
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.reviewGates} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        <ReviewGatesAdmin
          initial={gates ?? []}
          canManage={me.permissions.includes('review.gate.manage')}
          canEditTemplates={me.permissions.includes('review.template.edit')}
          {...(typeof gate === 'string' ? { initialGateId: gate } : {})}
        />
      </div>
    </main>
  )
}
