import { ListOrdered, Printer } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CatalogBody } from '@/features/principles/catalog'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../../admin/admin-heading'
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
  const names = Object.fromEntries(divisions.map((d) => [d.code, d.name]))
  const canExport = me.permissions.includes('principle.create') || me.permissions.includes('users.manage')
  const href = (code?: string) => (code ? `/principles/catalog?division=${code}` : '/principles/catalog')
  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow')}
        image="/images/kv-city.jpg"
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
                <Link href="/principles/catalog/order">
                  <ListOrdered aria-hidden className="size-4" />
                  {t('order')}
                </Link>
              </Button>
            ) : null}
            {canExport ? (
              <Button asChild className="rounded-full">
                <Link href={`/principles/catalog/print${division ? `?division=${division}` : ''}`}>
                  <Printer aria-hidden className="size-4" />
                  {t('print')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="grid gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:px-8">
        <nav aria-label={t('toc')} className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-wrap gap-1.5 lg:flex-col" role="group" aria-label={t('division')}>
            {[{ code: undefined, name: t('allDivisions') }, ...divisions].map((d) => (
              <Link
                key={d.code ?? 'all'}
                href={href(d.code)}
                aria-current={d.code === division ? 'page' : undefined}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-sm font-bold transition-colors',
                  d.code === division
                    ? 'border-transparent bg-action text-white'
                    : 'text-muted hover:text-foreground',
                )}
              >
                {d.name}
              </Link>
            ))}
          </div>
          <ol className="hidden flex-col gap-3 text-sm lg:flex">
            {(areas ?? [])
              .filter((a) => a.principles.length > 0)
              .map((a) => (
                <li key={a.area}>
                  <a href={`#area-${a.area}`} className="font-black text-brand hover:text-primary">
                    {t(`area.${a.area}`)}
                  </a>
                  <ol className="mt-1.5 flex flex-col gap-1 border-l pl-3">
                    {a.principles.map((p) => (
                      <li key={p.code}>
                        <a href={`#${p.code}`} className="line-clamp-1 text-muted hover:text-foreground">
                          {p.name}
                        </a>
                      </li>
                    ))}
                  </ol>
                </li>
              ))}
          </ol>
        </nav>
        <CatalogBody areas={areas ?? []} divisionNames={names} />
      </div>
    </main>
  )
}
