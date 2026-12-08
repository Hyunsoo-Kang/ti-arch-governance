import { getTranslations } from 'next-intl/server'
import { titleParam } from '@/shared/lib/search-params'
import { NewDocumentShell } from '@/shared/ui/new-document-shell'
import { NewPrincipleForm } from '@/features/principles/new-principle-form'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { principleOptions } from '../principle-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function NewPrinciplePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ writable, divisions }, t, query] = await Promise.all([
    principleOptions(),
    getTranslations('principles.new'),
    searchParams,
  ])
  if (writable.size === 0) return <AdminForbidden message={t('forbidden')} />
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.principleNew} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <NewDocumentShell tips={t.raw('tips') as string[]}>
          <NewPrincipleForm
            writable={Object.fromEntries(writable)}
            divisions={divisions}
            initialTitle={titleParam(query['title'])}
          />
        </NewDocumentShell>
      </div>
    </main>
  )
}
