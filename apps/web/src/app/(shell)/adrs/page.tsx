import { FileSpreadsheet, Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { AdrList } from '@/features/adrs/adr-list'
import { filtersFrom } from '@/features/adrs/adr-filters'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { AdminHeading } from '../admin/admin-heading'
import { adrOptions } from './adr-options'
import { HERO } from '@/shared/ui/hero-images'
import { routes } from '@/shared/lib/routes'

export default async function AdrsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ me, divisions }, query, t] = await Promise.all([
    adrOptions(),
    searchParams,
    getTranslations('adrs.list'),
  ])
  const canCreate = me.permissions.includes('adr.create') || me.permissions.includes('adr.propose')
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.adrs}
        title={t('title')}
        lead={t('lead')}
        action={
          <div className="flex flex-wrap gap-2">
            {canCreate ? (
              <Button asChild variant="outline" className={heroButtonClass}>
                <Link href="/adrs/import">
                  <FileSpreadsheet aria-hidden className="size-4" />
                  {t('import')}
                </Link>
              </Button>
            ) : null}
            {canCreate ? (
              <Button asChild className="rounded-full">
                <Link href={routes.adrs.create()}>
                  <Plus aria-hidden strokeWidth={2} className="size-4" />
                  {t('new')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <AdrList initial={filtersFrom(query)} divisions={divisions} />
      </div>
    </main>
  )
}
