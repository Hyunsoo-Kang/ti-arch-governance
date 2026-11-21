import { getTranslations } from 'next-intl/server'
import { TermTable } from '@/features/taxonomy/term-table'
import { getMe } from '../../me'
import { AdminForbidden, AdminHeading } from '../admin-heading'

export default async function TaxonomyPage() {
  const [me, t] = await Promise.all([getMe(), getTranslations('taxonomy')])
  if (!me.permissions.includes('taxonomy.manage')) return <AdminForbidden message={t('forbidden')} />
  return (
    <main>
      <AdminHeading eyebrow="TAXONOMY" image="/images/kv-city.jpg" title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <TermTable />
      </div>
    </main>
  )
}
