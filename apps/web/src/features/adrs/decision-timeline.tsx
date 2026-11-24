'use client'

import { useQuery } from '@tanstack/react-query'
import {
  Archive,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Cpu,
  FileText,
  GitBranch,
  History,
  type LucideIcon,
  Server,
  Table2,
  X,
} from 'lucide-react'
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
const EVENT_KINDS = ['approved', 'superseded', 'deprecated'] as const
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
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex h-10 items-center gap-2 rounded-full border border-primary/40 bg-primary/6 pr-1 pl-3 text-sm font-bold text-link">
          {target.kind === 'system' ? (
            <Server aria-hidden className="size-4" />
          ) : (
            <Cpu aria-hidden className="size-4" />
          )}
          {target.name}
          <button
            type="button"
            aria-label={t('clear')}
            onClick={() => setTarget(null)}
            className="grid size-8 place-items-center rounded-full hover:bg-primary/10"
          >
            <X aria-hidden className="size-4" />
          </button>
        </span>
        <div
          role="radiogroup"
          aria-label={t('view')}
          className="ml-auto flex rounded-full border bg-surface p-0.5"
        >
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors',
                view === v ? 'bg-action text-white' : 'text-muted hover:text-foreground',
              )}
            >
              {v === 'list' ? (
                <History aria-hidden className="size-3.5" />
              ) : (
                <Table2 aria-hidden className="size-3.5" />
              )}
              {t(v)}
            </button>
          ))}
        </div>
      </div>

      {/* 요약: 사건 종류별 수·다룬 ADR·기간 */}
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {EVENT_KINDS.map((kind) => {
          const { icon: Icon, tone, soft } = KIND[kind]
          return (
            <div key={kind} className="flex items-center gap-3 rounded-2xl border bg-surface p-4">
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', soft, tone)}>
                <Icon aria-hidden className="size-5" />
              </span>
              <div>
                <dt className="text-xs text-muted">{t(`kind.${kind}`)}</dt>
                <dd className="text-xl font-black tabular-nums">
                  {events.isPending ? <Skeleton className="mt-1 h-5 w-8" /> : count(kind)}
                </dd>
              </div>
            </div>
          )
        })}
        <div className="flex items-center gap-3 rounded-2xl border bg-surface p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-link">
            <FileText aria-hidden className="size-5" />
          </span>
          <div>
            <dt className="text-xs text-muted">{t('stats.adrs')}</dt>
            <dd className="text-xl font-black tabular-nums">
              {events.isPending ? <Skeleton className="mt-1 h-5 w-8" /> : adrCount}
            </dd>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border bg-surface p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
            <CalendarRange aria-hidden className="size-5" />
          </span>
          <div className="min-w-0">
            <dt className="text-xs text-muted">{t('stats.period')}</dt>
            <dd className="font-mono text-sm leading-tight font-bold tabular-nums">
              {events.isPending ? (
                <Skeleton className="mt-1 h-4 w-[96px]" />
              ) : first && last ? (
                formatKstDate(first.at) === formatKstDate(last.at) ? (
                  formatKstDate(first.at)
                ) : (
                  <>
                    {formatKstDate(first.at)}
                    <span className="block text-xs font-medium text-muted">~ {formatKstDate(last.at)}</span>
                  </>
                )
              ) : (
                '—'
              )}
            </dd>
          </div>
        </div>
      </dl>

      {events.isPending ? (
        <div className="flex flex-col gap-3">
          <LoadingStatus label={t('loading')} />
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              aria-hidden
              className="grid grid-cols-[3.5rem_1.25rem_minmax(0,1fr)] items-center gap-x-2"
            >
              <Skeleton className="ml-auto h-3 w-[36px]" />
              <Skeleton className="mx-auto size-3" />
              <Skeleton className="h-[68px] w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : events.error ? (
        <Alert tone="error">{problem(events.error)}</Alert>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed bg-surface px-6 py-12 text-center">
          <History aria-hidden className="size-8 text-muted" />
          <p className="text-sm font-bold">{t('empty')}</p>
          <p className="text-xs text-muted">{t('emptyHint')}</p>
        </div>
      ) : view === 'list' ? (
        <ol className="flex flex-col gap-8">
          {[...byDate].map(([day, items]) => (
            <li key={day}>
              <div className="mb-3 flex items-center gap-3 pl-[4.75rem]">
                <span className="rounded-full bg-surface-2 px-3 py-1 font-mono text-xs font-bold">{day}</span>
                <span className="text-xs text-muted">{formatRelative(items[0]?.at ?? day)}</span>
                <span aria-hidden className="h-px flex-1 bg-border" />
              </div>
              <ol>
                {items.map((event, index) => {
                  const { icon: Icon, tone, dot, accent, soft } = KIND[event.kind]
                  const lastRow = index === items.length - 1
                  return (
                    <li
                      key={`${event.kind}-${event.code}-${event.versionNo ?? ''}`}
                      className="grid grid-cols-[3.5rem_1.25rem_minmax(0,1fr)] items-stretch gap-x-2"
                    >
                      <time
                        dateTime={event.at}
                        className="pt-[22px] text-right font-mono text-xs text-muted tabular-nums"
                      >
                        {formatKstTime(event.at)}
                      </time>
                      <span aria-hidden className="relative flex justify-center">
                        <span className={cn('absolute top-0 w-0.5 bg-border', lastRow ? 'h-7' : 'h-full')} />
                        <span
                          className={cn('relative mt-6 size-3 rounded-full ring-4 ring-background', dot)}
                        />
                      </span>
                      <div
                        className={cn(
                          'mb-3 flex min-w-0 items-center gap-4 rounded-xl border border-l-4 bg-surface px-4 py-3.5 transition-colors hover:bg-surface-2',
                          accent,
                        )}
                      >
                        <span
                          className={cn('grid size-9 shrink-0 place-items-center rounded-lg', soft, tone)}
                        >
                          <Icon aria-hidden className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-2 text-xs">
                            <span className={cn('font-bold', tone)}>{t(`kind.${event.kind}`)}</span>
                            <Link
                              href={`/adrs/${event.code}${event.versionNo ? `?v=${event.versionNo}` : ''}`}
                              className="font-mono font-bold text-link hover:underline"
                            >
                              {event.code}
                              {event.versionNo ? `@v${event.versionNo}` : ''}
                            </Link>
                          </p>
                          <p className="mt-0.5 truncate text-sm font-bold">{event.title}</p>
                        </div>
                        {event.by ? (
                          <Link
                            href={`/adrs/${event.by}`}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-bold text-link hover:border-primary"
                          >
                            <span className="text-muted">{t('replacedBy')}</span>
                            <ArrowRight aria-hidden className="size-3.5" />
                            <span className="font-mono">{event.by}</span>
                          </Link>
                        ) : event.versionNo && event.versionNo > 1 ? (
                          <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-bold text-muted">
                            {t('revision', { versionNo: event.versionNo })}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </li>
          ))}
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
