import { getTranslations } from 'next-intl/server'
import { NewDocumentShell } from '@/shared/ui/new-document-shell'
import { NewPrincipleForm } from '@/features/principles/new-principle-form'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { principleOptions } from '../principle-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function NewPrinciplePage() {
  const [{ writable, divisions }, t] = await Promise.all([
    principleOptions(),
    getTranslations('principles.new'),
  ])
  if (writable.size === 0) return <AdminForbidden message={t('forbidden')} />
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.principleNew} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <NewDocumentShell tips={t.raw('tips') as string[]}>
          <NewPrincipleForm writable={Object.fromEntries(writable)} divisions={divisions} />
        </NewDocumentShell>
      </div>
    </main>
  )
}
