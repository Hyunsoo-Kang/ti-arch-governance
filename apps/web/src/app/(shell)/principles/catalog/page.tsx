import { ListOrdered, Printer } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CatalogReader } from '@/features/principles/catalog/catalog-reader'
import { principleRoutes } from '@/features/principles/principle-routes'
import { serverApi } from '@/shared/lib/api/server'
import { paramReader } from '@/shared/lib/search-params'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../../admin/admin-heading'
import { principleOptions } from '../principle-options'
import { HERO } from '@/shared/ui/hero-images'

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ me, writable, divisions }, query, t, api] = await Promise.all([
    principleOptions(),
    searchParams,
    getTranslations('principles.catalog'),
    serverApi(),
  ])
  const one = paramReader(query)
  const division = divisions.find((d) => d.code === one('division'))?.code
  const code = one('p') ?? null
  const { data: areas } = await api.GET('/api/v1/principles/catalog', {
    params: { query: division ? { division } : {} },
  })
  const canExport = me.permissions.includes('principle.create') || me.permissions.includes('users.manage')
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.principleCatalog}
        compact
        title={t('title')}
        lead={t('lead')}
        action={
          <div className="flex gap-2">
            {writable.size > 0 ? (
              <Button
                asChild
                variant="outline"
                className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
              >
                <Link href={principleRoutes.catalogOrder()}>
                  <ListOrdered aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('order')}
                </Link>
              </Button>
            ) : null}
            {canExport ? (
              <Button
                asChild
                variant="outline"
                className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
              >
                <Link href={principleRoutes.catalogPrint(division)}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('print')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <CatalogReader
          initial={areas ?? []}
          initialDivision={division ?? 'all'}
          initialCode={code}
          divisions={divisions}
          canExport={canExport}
        />
      </div>
    </main>
  )
}
