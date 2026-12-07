import { List, Printer } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { RadarBoard } from '@/features/baselines/radar-board'
import { RunIntelButton } from '@/features/baselines/tech-intel'
import { radarFiltersFrom, radarQueryString, radarViewFrom } from '@/features/baselines/radar-filters'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { AdminHeading } from '../../admin/admin-heading'
import { principleOptions } from '../../principles/principle-options'
import { HERO } from '@/shared/ui/hero-images'
import { routes } from '@/shared/lib/routes'

export default async function RadarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ me, divisions }, query, t, tl] = await Promise.all([
    principleOptions(),
    searchParams,
    getTranslations('baselines.radar'),
    getTranslations('baselines.list'),
  ])
  const initial = radarFiltersFrom(
    query,
    divisions.map((d) => d.code),
  )
  const canManageIntel = me.permissions.includes('taxonomy.manage')
  const canExport = me.permissions.includes('baseline.create') || me.permissions.includes('users.manage')
  return (
    <main className="flex flex-col lg:min-h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.radar}
        title={t('title')}
        lead={t('lead')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canManageIntel ? <RunIntelButton /> : null}
            <Button asChild variant="outline" className={heroButtonClass}>
              <Link href={routes.baselines.list()}>
                <List aria-hidden strokeWidth={1.75} className="size-4" />
                {tl('title')}
              </Link>
            </Button>
            {canExport ? (
              <Button asChild variant="outline" className={heroButtonClass}>
                <Link href={routes.baselines.radarPrint(radarQueryString(initial))}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('print')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="flex flex-1 flex-col px-4 pb-10 sm:px-6 lg:px-8">
        <RadarBoard
          initial={initial}
          initialView={radarViewFrom(query)}
          divisions={divisions}
          canManageIntel={canManageIntel}
        />
      </div>
    </main>
  )
}
