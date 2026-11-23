import { getTranslations } from 'next-intl/server'
import { NewAdrForm } from '@/features/adrs/new-adr-form'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { adrOptions } from '../adr-options'

export default async function NewAdrPage() {
  const [{ writable, proposer, divisions }, t] = await Promise.all([
    adrOptions(),
    getTranslations('adrs.new'),
  ])
  const canCreate =
    writable.size > 0 || (proposer !== null && (proposer.common || proposer.divisions.length > 0))
  if (!canCreate) return <AdminForbidden message={t('noScope')} />
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image="/images/kv-data.jpg" title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <NewAdrForm writable={Object.fromEntries(writable)} proposer={proposer} divisions={divisions} />
      </div>
    </main>
  )
}
