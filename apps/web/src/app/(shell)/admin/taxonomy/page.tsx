import { getTranslations } from 'next-intl/server'
import { TaxonomyAdmin } from '@/features/taxonomy/taxonomy-admin'
import { getMe } from '../../me'
import { AdminForbidden, AdminHeading } from '../admin-heading'
import { HERO } from '@/shared/ui/hero-images'

export default async function TaxonomyPage() {
  const [me, t] = await Promise.all([getMe(), getTranslations('taxonomy')])
  if (!me.permissions.includes('taxonomy.manage')) return <AdminForbidden message={t('forbidden')} />
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading eyebrow="TAXONOMY" image={HERO.taxonomy} title={t('title')} lead={t('lead')} />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <TaxonomyAdmin />
      </div>
    </main>
  )
}
