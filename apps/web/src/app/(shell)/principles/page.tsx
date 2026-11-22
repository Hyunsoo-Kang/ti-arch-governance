import { BookOpenText, Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { filtersFrom } from '@/features/principles/principle-filters'
import { PrincipleList } from '@/features/principles/principle-list'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { principleOptions } from './principle-options'

export default async function PrinciplesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ me, divisions }, query, t] = await Promise.all([
    principleOptions(),
    searchParams,
    getTranslations('principles.list'),
  ])
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          <>
            <Button asChild variant="outline" size="toolbar" className="rounded-full">
              <Link href="/principles/catalog">
                <BookOpenText aria-hidden strokeWidth={1.75} className="size-4" />
                {t('catalog')}
              </Link>
            </Button>
            {me.permissions.includes('principle.create') ? (
              <Button asChild size="toolbar" className="rounded-full">
                <Link href="/principles/new">
                  <Plus aria-hidden strokeWidth={2} className="size-4" />
                  {t('new')}
                </Link>
              </Button>
            ) : null}
          </>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <PrincipleList initial={filtersFrom(query)} divisions={divisions} />
      </div>
    </main>
  )
}
