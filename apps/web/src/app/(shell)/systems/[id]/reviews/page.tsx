import { CalendarRange, Lock } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { SystemTabs } from '@/features/compliance/system-compliance'
import { GateProgress } from '@/features/reviews/gate-progress'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../../admin/admin-heading'
import { getMe } from '../../../me'

/** 시스템 게이트 현황(005 FR-033): 회차를 고르면 게이트마다 어디까지 왔는지 노선으로 보여 준다 */
export default async function SystemGatesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ id }, query, t, api, me] = await Promise.all([
    params,
    searchParams,
    getTranslations('reviews.gates'),
    serverApi(),
    getMe(),
  ])
  const { data: cycles } = await api.GET('/api/v1/systems/{systemId}/review-cycles', {
    params: { path: { systemId: id } },
  })
  if (!cycles) notFound()
  const wanted = typeof query['cycle'] === 'string' ? query['cycle'] : null
  const cycle =
    cycles.find((c) => c.id === wanted) ?? cycles.find((c) => c.status === 'open') ?? cycles.at(-1) ?? null
  const { data: gates } = cycle
    ? await api.GET('/api/v1/review-cycles/{cycleId}/gates', { params: { path: { cycleId: cycle.id } } })
    : { data: [] }
  const named = typeof query['name'] === 'string' ? query['name'] : null
  const systemName = named ?? gates?.find((g) => g.review)?.review?.system.name ?? t('title')
  const nameParam = named ? `&name=${encodeURIComponent(named)}` : ''

  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.reviews} title={systemName} lead={t('lead')} />
      <div className="flex flex-col gap-6 px-4 pb-16 sm:px-6 lg:px-8">
        <SystemTabs
          systemId={id}
          active="reviews"
          name={named ?? (systemName === t('title') ? null : systemName)}
        />
        {cycles.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted">
            {t('noCycles')}
          </p>
        ) : (
          <>
            <nav aria-label={t('cycle')} className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-muted">
                <CalendarRange aria-hidden className="size-4" />
                {t('cycle')}
              </span>
              {cycles.map((c) => {
                const on = c.id === cycle?.id
                return (
                  <Link
                    key={c.id}
                    href={`/systems/${id}/reviews?cycle=${c.id}${nameParam}`}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition-colors',
                      on
                        ? 'border-transparent bg-action text-white'
                        : 'bg-surface text-muted hover:text-foreground',
                    )}
                  >
                    {c.label ?? c.name}
                    {c.status === 'closed' ? <Lock aria-label={t('closed')} className="size-3.5" /> : null}
                  </Link>
                )
              })}
            </nav>
            <GateProgress
              key={cycle?.id}
              gates={gates ?? []}
              systemId={id}
              systemName={systemName}
              canCreate={me.permissions.includes('review.create') && cycle?.status === 'open'}
            />
          </>
        )}
      </div>
    </main>
  )
}
