import { getTranslations } from 'next-intl/server'
import { DecisionTimeline } from '@/features/adrs/timeline/decision-timeline'
import { timelineTargetFrom } from '@/features/adrs/timeline/timeline-model'
import { AdminHeading } from '../../admin/admin-heading'
import { adrOptions } from '../adr-options'
import { HERO } from '@/shared/ui/hero-images'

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
  const initial = timelineTargetFrom(query)
  return (
    <main className="flex min-h-[calc(100%-4rem)] flex-col">
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.adrTimeline} title={t('title')} lead={t('lead')} />
      <div className="flex flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <DecisionTimeline initial={initial} categories={categories} systemDivisions={systemDivisions} />
      </div>
    </main>
  )
}
