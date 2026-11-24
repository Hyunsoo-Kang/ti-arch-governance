import { getTranslations } from 'next-intl/server'
import { DecisionTimeline, type TimelineTarget } from '@/features/adrs/decision-timeline'
import { AdminHeading } from '../../admin/admin-heading'
import { adrOptions } from '../adr-options'
import { HERO } from '@/shared/ui/hero-images'

/** 결정 타임라인(004 FR-027) */
export default async function AdrTimelinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ categories, systemDivisions }, query, t] = await Promise.all([
    adrOptions(),
    searchParams,
    getTranslations('adrs.timeline'),
  ])
  const one = (key: string) => {
    const value = query[key]
    return Array.isArray(value) ? value[0] : value
  }
  const systemId = one('systemId')
  const technologyId = one('technologyId')
  const initial: TimelineTarget | null = systemId
    ? { kind: 'system', id: systemId, name: one('systemName') ?? '' }
    : technologyId
      ? { kind: 'technology', id: technologyId, name: one('technologyName') ?? '' }
      : null
  return (
    <main className="flex min-h-[calc(100%-4rem)] flex-col">
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.adrTimeline} title={t('title')} lead={t('lead')} />
      <div className="flex flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <DecisionTimeline initial={initial} categories={categories} systemDivisions={systemDivisions} />
      </div>
    </main>
  )
}
