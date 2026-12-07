import { getTranslations } from 'next-intl/server'
import { parseProjectRef } from '@/shared/lib/project-ref'
import { titleParam } from '@/shared/lib/search-params'
import { NewDocumentShell } from '@/shared/ui/new-document-shell'
import { NewAdrForm } from '@/features/adrs/new-adr-form'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { adrOptions } from '../adr-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function NewAdrPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ writable, proposer, divisions }, t, query] = await Promise.all([
    adrOptions(),
    getTranslations('adrs.new'),
    searchParams,
  ])
  const project = parseProjectRef(query['project'])
  const title = titleParam(query['title'])
  const canCreate =
    writable.size > 0 || (proposer !== null && (proposer.common || proposer.divisions.length > 0))
  if (!canCreate) return <AdminForbidden message={t('noScope')} />
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.adrNew} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <NewDocumentShell tips={t.raw('tips') as string[]}>
          <NewAdrForm
            writable={Object.fromEntries(writable)}
            proposer={proposer}
            divisions={divisions}
            initialProject={project}
            initialTitle={title}
          />
        </NewDocumentShell>
      </div>
    </main>
  )
}
