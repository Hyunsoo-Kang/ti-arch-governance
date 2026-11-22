import { ListOrdered, Printer } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CatalogReader } from '@/features/principles/catalog-reader'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { principleOptions } from '../principle-options'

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
  const raw = query['division']
  const division = divisions.find((d) => d.code === (Array.isArray(raw) ? raw[0] : raw))?.code
  const { data: areas } = await api.GET('/api/v1/principles/catalog', {
    params: { query: division ? { division } : {} },
  })
  const canExport = me.permissions.includes('principle.create') || me.permissions.includes('users.manage')
  return (
    <main>
      <PageHeader
        title={t('title')}
        description={t('lead')}
        actions={
          <>
            {writable.size > 0 ? (
              <Button asChild variant="outline" size="toolbar" className="rounded-full">
                <Link href="/principles/catalog/order">
                  <ListOrdered aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('order')}
                </Link>
              </Button>
            ) : null}
            {canExport ? (
              <Button asChild variant="outline" size="toolbar" className="rounded-full">
                <Link href={`/principles/catalog/print${division ? `?division=${division}` : ''}`}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('print')}
                </Link>
              </Button>
            ) : null}
          </>
        }
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <CatalogReader initial={areas ?? []} initialDivision={division ?? 'all'} divisions={divisions} />
      </div>
    </main>
  )
}
