import { getTranslations } from 'next-intl/server'
import { NewDocumentShell } from '@/shared/ui/new-document-shell'
import { NewBaselineForm } from '@/features/baselines/new-baseline-form'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { baselineOptions } from '../baseline-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function NewBaselinePage() {
  const [{ writable, divisions }, t] = await Promise.all([
    baselineOptions(),
    getTranslations('baselines.new'),
  ])
  if (writable.size === 0) return <AdminForbidden message={t('forbidden')} />
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.baselineNew} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <NewDocumentShell tips={t.raw('tips') as string[]}>
          <NewBaselineForm writable={Object.fromEntries(writable)} divisions={divisions} />
        </NewDocumentShell>
      </div>
    </main>
  )
}
