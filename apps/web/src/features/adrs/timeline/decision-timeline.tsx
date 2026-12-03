'use client'

import { useQuery } from '@tanstack/react-query'
import { Route } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { Alert } from '@/shared/ui/field'
import { Skeleton } from '@/shared/ui/skeleton'
import type { CategoryOption } from '@/shared/ui/technology-combobox'
import { adrQueries } from '../queries'
import { type SystemDivision, TargetPicker } from './target-picker'
import { TimelineList } from './timeline-list'
import {
  groupByDay,
  summarize,
  type TimelineTarget,
  type TimelineView,
  timelineUrl,
  VIEWS,
} from './timeline-model'
import { TimelineSkeleton } from './timeline-skeleton'
import { TimelineTable } from './timeline-table'

export function DecisionTimeline({
  initial,
  categories,
  systemDivisions,
}: {
  initial: TimelineTarget | null
  categories: CategoryOption[]
  systemDivisions: SystemDivision[]
}) {
  const t = useTranslations('adrs.timeline')
  const problem = useProblemMessage()
  const [target, setTarget] = useState<TimelineTarget | null>(initial)
  const [view, setView] = useState<TimelineView>('list')

  useEffect(() => {
    window.history.replaceState(null, '', timelineUrl(target))
  }, [target])

  const events = useQuery({ ...adrQueries.timeline(target), enabled: target !== null })

  if (!target)
    return <TargetPicker categories={categories} systemDivisions={systemDivisions} onPick={setTarget} />

  const list = events.data ?? []
  // 두 보기 모두 최신순(서버는 시간순으로 준다)
  const newest = [...list].reverse()
  const summary = summarize(list)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end gap-x-8 gap-y-4 border-b pb-6">
        <div className="min-w-0">
          <p className="text-xs font-bold text-muted">
            {target.kind === 'system' ? t('system') : t('technology')}
          </p>
          <h2 className="mt-1 flex flex-wrap items-baseline gap-x-3 text-3xl font-black tracking-tight text-brand">
            {target.name}
            <button
              type="button"
              onClick={() => setTarget(null)}
              className="text-sm font-bold text-link underline-offset-4 hover:underline"
            >
              {t('change')}
            </button>
            {target.kind === 'system' ? (
              <Link
                href={routes.systems.reviews(target.id, { name: target.name })}
                className="inline-flex items-center gap-1 text-sm font-bold text-link underline-offset-4 hover:underline"
              >
                <Route aria-hidden className="size-4" />
                {t('gateStatus')}
              </Link>
            ) : null}
          </h2>
          <p className="mt-2 text-sm text-muted tabular-nums">
            {events.isPending ? (
              <Skeleton className="mt-1 h-3 w-[280px]" />
            ) : list.length === 0 ? (
              t('summaryEmpty')
            ) : (
              [
                t('summary.adrs', { count: summary.adrs }),
                t('summary.approved', { count: summary.approved }),
                summary.superseded > 0 ? t('summary.superseded', { count: summary.superseded }) : null,
                summary.deprecated > 0 ? t('summary.deprecated', { count: summary.deprecated }) : null,
                summary.range,
              ]
                .filter(Boolean)
                .join(' · ')
            )}
          </p>
        </div>
        <div role="radiogroup" aria-label={t('view')} className="ml-auto flex gap-5">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn(
                'border-b-2 pb-1 text-sm font-bold transition-colors',
                view === v
                  ? 'border-brand text-brand'
                  : 'border-transparent text-muted hover:text-foreground',
              )}
            >
              {t(v)}
            </button>
          ))}
        </div>
      </header>

      {events.isPending ? (
        <TimelineSkeleton />
      ) : events.error ? (
        <Alert tone="error">{problem(events.error)}</Alert>
      ) : list.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-base font-bold">{t('empty')}</p>
          <p className="mt-2 text-sm text-muted">{t('emptyHint')}</p>
        </div>
      ) : view === 'list' ? (
        <TimelineList byDate={groupByDay(newest)} />
      ) : (
        <TimelineTable events={newest} />
      )}
    </div>
  )
}
