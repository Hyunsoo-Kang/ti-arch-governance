import { getTranslations } from 'next-intl/server'
import { AdrImportForm } from '@/features/adrs/adr-import-form'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { adrOptions } from '../adr-options'

export default async function AdrImportPage() {
  const [{ writable, proposer }, t, tn] = await Promise.all([
    adrOptions(),
    getTranslations('adrs.import'),
    getTranslations('adrs.new'),
  ])
  if (!writable.size && !(proposer && (proposer.common || proposer.divisions.length)))
    return <AdminForbidden message={tn('noScope')} />

  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.adrNew} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <AdrImportForm />
      </div>
    </main>
  )
}
