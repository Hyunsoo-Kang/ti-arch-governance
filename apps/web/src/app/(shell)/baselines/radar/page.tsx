import { List, Printer } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { type RadarFilters, RadarBoard } from '@/features/baselines/radar-board'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../../admin/admin-heading'
import { principleOptions } from '../../principles/principle-options'
import { HERO } from '@/shared/ui/hero-images'

const AREAS = new Set(['AA', 'TA', 'DA'])
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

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
  const area = one(query['area'])
  const division = one(query['division'])
  const initial: RadarFilters = {
    area: area && AREAS.has(area) ? (area as RadarFilters['area']) : 'all',
    division: divisions.some((d) => d.code === division) ? (division as RadarFilters['division']) : 'all',
  }
  const canExport = me.permissions.includes('baseline.create') || me.permissions.includes('users.manage')
  const heroButton = 'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'
  const printQuery = new URLSearchParams({
    ...(initial.area !== 'all' ? { area: initial.area } : {}),
    ...(initial.division !== 'all' ? { division: initial.division } : {}),
  }).toString()
  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.radar}
        title={t('title')}
        lead={t('lead')}
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline" className={heroButton}>
              <Link href="/baselines">
                <List aria-hidden strokeWidth={1.75} className="size-4" />
                {tl('title')}
              </Link>
            </Button>
            {canExport ? (
              <Button asChild variant="outline" className={heroButton}>
                <Link href={`/baselines/radar/print${printQuery ? `?${printQuery}` : ''}`}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('print')}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="px-4 pb-10 sm:px-6 lg:px-8">
        <RadarBoard initial={initial} divisions={divisions} />
      </div>
    </main>
  )
}
