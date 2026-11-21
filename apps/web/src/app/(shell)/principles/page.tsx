import { Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { StatusBadge } from '@/shared/ui/status-badge'
import { AdminHeading } from '../admin/admin-heading'
import { getMe } from '../me'

export default async function PrinciplesPage() {
  const [me, t, api] = await Promise.all([getMe(), getTranslations('principles.list'), serverApi()])
  const { data } = await api.GET('/api/v1/artifacts', { params: { query: { type: 'PRN', limit: 50 } } })
  const items = data?.items ?? []
  return (
    <main>
      <AdminHeading
        eyebrow="PRINCIPLES"
        image="/images/kv-data.jpg"
        title={t('title')}
        lead={t('lead')}
        action={
          me.permissions.includes('principle.create') ? (
            <Button asChild className="rounded-full">
              <Link href="/principles/new">
                <Plus aria-hidden className="size-4" />
                {t('new')}
              </Link>
            </Button>
          ) : null
        }
      />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        {items.length === 0 ? (
          <p className="rounded-2xl border bg-surface p-8 text-center text-sm text-muted">{t('empty')}</p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-2xl border bg-surface">
            {items.map((item) => (
              <li key={item.code}>
                <Link
                  href={`/principles/${item.code}`}
                  className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2"
                >
                  <span className="w-28 shrink-0 font-mono text-xs font-bold text-muted">{item.code}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{item.title}</span>
                  <StatusBadge status={item.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
