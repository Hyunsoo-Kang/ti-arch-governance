'use client'

import { useQuery } from '@tanstack/react-query'
import { Archive, ArrowRight, CheckCircle2, Cpu, GitBranch, type LucideIcon, Server } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatKstDateTime, formatKstTime, formatRelative } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'

type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'
type EventKind = 'approved' | 'superseded' | 'deprecated'
export type TimelineTarget = { kind: 'system' | 'technology'; id: string; name: string }

const TARGET_KINDS = ['technology', 'system'] as const
const VIEWS = ['list', 'table'] as const
const SUGGESTIONS = 8

const KIND: Record<EventKind, { icon: LucideIcon; tone: string; dot: string; accent: string; soft: string }> =
  {
    approved: {
      icon: CheckCircle2,
      tone: 'text-st-accepted',
      dot: 'bg-st-accepted',
      accent: 'border-l-st-accepted',
      soft: 'bg-st-accepted/10',
    },
    superseded: {
      icon: GitBranch,
      tone: 'text-st-superseded',
      dot: 'bg-st-superseded',
      accent: 'border-l-st-superseded',
      soft: 'bg-st-superseded/10',
    },
    deprecated: {
      icon: Archive,
      tone: 'text-st-deprecated',
      dot: 'bg-st-deprecated',
      accent: 'border-l-st-deprecated',
      soft: 'bg-st-deprecated/10',
    },
  }

function urlOf(target: TimelineTarget | null): string {
  if (!target) return '/adrs/timeline'
  const search = new URLSearchParams({
    [target.kind === 'system' ? 'systemId' : 'technologyId']: target.id,
    [target.kind === 'system' ? 'systemName' : 'technologyName']: target.name,
  })
  return `/adrs/timeline?${search.toString()}`
}

/** 결정 타임라인(004 FR-027·FR-028): 시스템이나 기술 하나를 골라 승인·대체·폐기 사건을 시간순으로, 표로도 본다 */
export function DecisionTimeline({
  initial,
  categories,
  systemDivisions,
}: {
  initial: TimelineTarget | null
  categories: CategoryOption[]
  systemDivisions: { code: DivisionCode; name: string }[]
}) {
  const t = useTranslations('adrs.timeline')
  const problem = useProblemMessage()
  const [target, setTarget] = useState<TimelineTarget | null>(initial)
  const [view, setView] = useState<'list' | 'table'>('list')

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(target))
  }, [target])

  const events = useQuery({
    queryKey: ['adr-timeline', target?.kind, target?.id],
    enabled: target !== null,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/adrs/timeline', {
          params: {
            query: target?.kind === 'system' ? { systemId: target.id } : { technologyId: target?.id ?? '' },
          },
        }),
      ),
  })

  if (!target)
    return <TargetPicker categories={categories} systemDivisions={systemDivisions} onPick={setTarget} />

  const list = events.data ?? []
  // 두 보기 모두 최신순(서버는 시간순으로 준다)
  const newest = [...list].reverse()
  const byDate = new Map<string, typeof list>()
  for (const event of newest) {
    const day = formatKstDate(event.at)
    byDate.set(day, [...(byDate.get(day) ?? []), event])
  }
  const count = (kind: EventKind) => list.filter((e) => e.kind === kind).length
  const adrCount = new Set(list.map((e) => e.code)).size
  const first = list[0]
  const last = list.at(-1)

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
          </h2>
          <p className="mt-2 text-sm text-muted tabular-nums">
            {events.isPending ? (
              <Skeleton className="mt-1 h-3 w-[280px]" />
            ) : list.length === 0 ? (
              t('summaryEmpty')
            ) : (
              [
                t('summary.adrs', { count: adrCount }),
                t('summary.approved', { count: count('approved') }),
                count('superseded') > 0 ? t('summary.superseded', { count: count('superseded') }) : null,
                count('deprecated') > 0 ? t('summary.deprecated', { count: count('deprecated') }) : null,
                first && last
                  ? formatKstDate(first.at) === formatKstDate(last.at)
                    ? formatKstDate(first.at)
                    : `${formatKstDate(first.at)} – ${formatKstDate(last.at)}`
                  : null,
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
        <div className="flex flex-col">
          <LoadingStatus label={t('loading')} />
          {[0, 1].map((group) => (
            <div
              key={group}
              aria-hidden
              className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-8 border-b py-6"
            >
              <div className="flex flex-col items-end gap-2">
                <Skeleton className="h-7 w-10" />
                <Skeleton className="h-2.5 w-14" />
              </div>
              <div className="flex flex-col gap-4">
                {[0, 1].map((row) => (
                  <div key={row} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4">
                    <Skeleton className="h-3 w-9" />
                    <div className="flex flex-col gap-2">
                      <Skeleton className={row ? 'h-3.5 w-[220px]' : 'h-3.5 w-[300px]'} />
                      <Skeleton className="h-2.5 w-[120px] opacity-60" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : events.error ? (
        <Alert tone="error">{problem(events.error)}</Alert>
      ) : list.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-base font-bold">{t('empty')}</p>
          <p className="mt-2 text-sm text-muted">{t('emptyHint')}</p>
        </div>
      ) : view === 'list' ? (
        <ol>
          {[...byDate].map(([day, items]) => {
            const [year, month, date] = day.split('-')
            return (
              <li
                key={day}
                className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-8 border-b py-6 last:border-b-0"
              >
                <div className="text-right">
                  <p className="text-3xl leading-none font-black text-brand tabular-nums">{date}</p>
                  <p className="mt-1.5 font-mono text-xs font-bold text-muted">
                    {year}.{month}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">{formatRelative(items[0]?.at ?? day)}</p>
                </div>
                <ol className="-my-2 flex flex-col">
                  {items.map((event) => (
                    <li
                      key={`${event.kind}-${event.code}-${event.versionNo ?? ''}`}
                      className="-mx-3 grid grid-cols-[3rem_minmax(0,1fr)_auto] items-baseline gap-x-4 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface"
                    >
                      <time dateTime={event.at} className="font-mono text-xs text-muted tabular-nums">
                        {formatKstTime(event.at)}
                      </time>
                      <div className="min-w-0">
                        <p className="flex min-w-0 items-baseline gap-2.5">
                          <span className={cn('shrink-0 text-xs font-bold', KIND[event.kind].tone)}>
                            {t(`kind.${event.kind}`)}
                          </span>
                          <Link
                            href={`/adrs/${event.code}${event.versionNo ? `?v=${event.versionNo}` : ''}`}
                            className="truncate font-bold text-foreground underline-offset-4 hover:text-link hover:underline"
                          >
                            {event.title}
                          </Link>
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-muted">
                          {event.code}
                          {event.versionNo ? `@v${event.versionNo}` : ''}
                        </p>
                      </div>
                      {event.by ? (
                        <Link
                          href={`/adrs/${event.by}`}
                          className="inline-flex items-center gap-1 font-mono text-xs font-bold text-link underline-offset-4 hover:underline"
                        >
                          <ArrowRight aria-hidden className="size-3.5" />
                          {event.by}
                        </Link>
                      ) : event.versionNo && event.versionNo > 1 ? (
                        <span className="text-xs text-muted">
                          {t('revision', { versionNo: event.versionNo })}
                        </span>
                      ) : (
                        <span />
                      )}
                    </li>
                  ))}
                </ol>
              </li>
            )
          })}
        </ol>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-background">
          <table className="w-full table-fixed text-[13px]">
            <caption className="sr-only">{t('title')}</caption>
            <thead className="border-b bg-surface text-left text-xs text-muted">
              <tr className="h-11">
                <th scope="col" className="w-40 px-4 font-medium">
                  {t('col.at')}
                </th>
                <th scope="col" className="w-28 px-4 font-medium">
                  {t('col.event')}
                </th>
                <th scope="col" className="px-4 font-medium">
                  {t('col.adr')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {newest.map((event) => (
                <tr key={`${event.kind}-${event.code}-${event.versionNo ?? ''}`} className="h-12">
                  <td className="px-4 font-mono text-xs text-muted tabular-nums">
                    {formatKstDateTime(event.at)}
                  </td>
                  <td className={cn('px-4 text-xs font-bold', KIND[event.kind].tone)}>
                    {t(`kind.${event.kind}`)}
                  </td>
                  <td className="truncate px-4">
                    <Link
                      href={`/adrs/${event.code}`}
                      className="font-mono text-xs font-bold text-link hover:underline"
                    >
                      {event.code}
                    </Link>{' '}
                    {event.title}
                    {event.by ? <span className="text-muted"> {t('by', { code: event.by })}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/** 대상 고르기: 직접 검색하거나, 결정이 많은 기술·시스템을 바로 누른다 */
function TargetPicker({
  categories,
  systemDivisions,
  onPick,
}: {
  categories: CategoryOption[]
  systemDivisions: { code: DivisionCode; name: string }[]
  onPick: (target: TimelineTarget) => void
}) {
  const t = useTranslations('adrs.timeline')
  const [picking, setPicking] = useState<'system' | 'technology'>('technology')
  const recent = useQuery({
    queryKey: ['adr-timeline-suggestions'],
    staleTime: 60_000,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/adrs', {
          params: { query: { status: 'approved', includeRetired: true, limit: 100 } },
        }),
      ),
  })
  const tally = (
    pick: (item: NonNullable<typeof recent.data>['items'][number]) => { id: string; name: string }[],
  ) => {
    const counts = new Map<string, { id: string; name: string; count: number }>()
    for (const item of recent.data?.items ?? [])
      for (const ref of pick(item))
        counts.set(ref.id, { ...ref, count: (counts.get(ref.id)?.count ?? 0) + 1 })
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, SUGGESTIONS)
  }
  const groups = [
    {
      kind: 'technology' as const,
      icon: Cpu,
      title: t('topTechnologies'),
      items: tally((i) => i.technologies),
    },
    { kind: 'system' as const, icon: Server, title: t('topSystems'), items: tally((i) => i.systems) },
  ]

  return (
    <div className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="flex flex-col gap-4 rounded-2xl border bg-surface p-6">
        <div>
          <h2 className="text-base font-black text-brand">{t('pick')}</h2>
          <p className="mt-1 text-xs text-muted">{t('pickHint')}</p>
        </div>
        <div role="radiogroup" aria-label={t('pick')} className="flex gap-2">
          {TARGET_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={picking === kind}
              onClick={() => setPicking(kind)}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition-colors',
                picking === kind
                  ? 'border-primary bg-primary text-white'
                  : 'bg-background hover:bg-surface-2',
              )}
            >
              {kind === 'system' ? (
                <Server aria-hidden className="size-4" />
              ) : (
                <Cpu aria-hidden className="size-4" />
              )}
              {kind === 'system' ? t('system') : t('technology')}
            </button>
          ))}
        </div>
        {picking === 'system' ? (
          <SystemCombobox
            value={[]}
            max={1}
            divisions={systemDivisions}
            onChange={(next) => {
              const picked = next.at(-1)
              if (picked) onPick({ kind: 'system', id: picked.id, name: picked.name })
            }}
          />
        ) : (
          <TechnologyCombobox
            value={null}
            categories={categories}
            disabled={false}
            label={t('pickTechnology')}
            onChange={(pick) => onPick({ kind: 'technology', id: pick.id, name: pick.name })}
          />
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {groups.map(({ kind, icon: Icon, title, items }) => (
          <section key={kind} className="flex flex-col gap-3 rounded-2xl border bg-surface p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-black text-brand">
              <Icon aria-hidden className="size-4" />
              {title}
            </h2>
            {recent.isPending ? (
              <ul className="flex flex-col gap-2" aria-hidden>
                {[0, 1, 2, 3].map((i) => (
                  <li
                    key={i}
                    className="flex h-10 items-center justify-between rounded-xl border bg-background px-3"
                  >
                    <Skeleton className={i % 2 ? 'h-3 w-[96px]' : 'h-3 w-[128px]'} />
                    <Skeleton className="h-5 w-8" />
                  </li>
                ))}
              </ul>
            ) : items.length === 0 ? (
              <p className="text-xs text-muted">{t('noSuggestions')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onPick({ kind, id: item.id, name: item.name })}
                      className="flex h-10 w-full items-center justify-between gap-3 rounded-xl border bg-background px-3 text-left text-sm font-bold transition-colors hover:border-primary hover:text-link"
                    >
                      <span className="truncate">{item.name}</span>
                      <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-link tabular-nums">
                        {t('decisions', { count: item.count })}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
