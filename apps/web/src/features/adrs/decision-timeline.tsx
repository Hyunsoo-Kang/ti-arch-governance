'use client'

import { useQuery } from '@tanstack/react-query'
import { Archive, ArrowRight, CheckCircle2, GitBranch, type LucideIcon, Route } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatKstDateTime, formatKstTime, formatRelative } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import DynamicText from '@/shared/ui/motion/dynamic-text'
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
            {target.kind === 'system' ? (
              <Link
                href={`/systems/${target.id}/reviews?name=${encodeURIComponent(target.name)}`}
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

const ROTATE_MS = 2000
const CLOUD_SKELETON = ['w-[160px]', 'w-[90px]', 'w-[120px]', 'w-[70px]', 'w-[110px]', 'w-[80px]'] as const

/**
 * 대상 고르기: 큰 문장 속 대상 이름이 Dynamic text로 바뀌며 결정이 많은 대상을 돌아가며 보여 주고(누르면 그 타임라인),
 * 아래에는 결정 건수만큼 글자가 큰 단어 지도로 후보를 펼친다. 직접 검색도 할 수 있다.
 */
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
  const [featured, setFeatured] = useState(0)
  const [paused, setPaused] = useState(false)
  const [grown, setGrown] = useState(false)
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
  const items = picking === 'technology' ? tally((i) => i.technologies) : tally((i) => i.systems)
  const current = items.length > 0 ? items[featured % items.length] : undefined
  const max = Math.max(1, ...items.map((i) => i.count))

  // 막대는 목록이 보일 때(대상 종류를 바꿀 때마다) 0에서 차오른다
  useEffect(() => {
    if (items.length === 0) return
    setGrown(false)
    const id = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setGrown(true)))
    return () => window.cancelAnimationFrame(id)
  }, [picking, items.length])

  // 문장 속 대상을 1위부터 차례로 넘긴다. 마우스를 올리면 멈추고, 움직임 줄이기 설정이면 넘기지 않는다
  useEffect(() => {
    if (paused || items.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setTimeout(() => setFeatured((f) => f + 1), ROTATE_MS)
    return () => window.clearTimeout(id)
  }, [featured, paused, items.length])
  const rows = Math.ceil(items.length / 2)

  return (
    <div className="flex flex-1 flex-col gap-8 pt-2">
      <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-labelledby="pick-title"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <p className="font-mono text-xs font-bold tracking-[0.3em] text-link">{t('pickEyebrow')}</p>
          <h2
            id="pick-title"
            className="mt-3 text-4xl leading-[1.12] font-black tracking-tight text-brand xl:text-5xl"
          >
            {/* 이름 줄은 한 줄로 고정: 이름 길이가 바뀌어도 아래가 밀리지 않는다 */}
            <span className="block whitespace-nowrap">
              {current ? (
                <button
                  type="button"
                  onClick={() => onPick({ kind: picking, id: current.id, name: current.name })}
                  className="inline text-link decoration-[3px] underline-offset-[10px] hover:underline focus-visible:underline focus-visible:outline-none"
                >
                  {/* 이름이 글자 단위로 바뀌는 동안에도 이름과 보이는 글이 어긋나지 않게 낭독용 글을 따로 둔다 */}
                  <span className="sr-only">{t('openTimeline', { name: current.name })}</span>
                  <span aria-hidden>
                    <DynamicText text={current.name} />
                  </span>
                </button>
              ) : (
                <span className="text-link">{picking === 'system' ? t('system') : t('technology')}</span>
              )}
              {t('pickParticle')}
            </span>
            <span className="block">{t('pickSentence')}</span>
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">{t('pickHint')}</p>
        </section>

        <section className="flex flex-col gap-4">
          <div role="radiogroup" aria-label={t('pick')} className="flex gap-6">
            {TARGET_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={picking === kind}
                onClick={() => {
                  setPicking(kind)
                  setFeatured(0)
                }}
                className={cn(
                  'border-b-2 pb-1 text-sm font-black transition-colors',
                  picking === kind
                    ? 'border-brand text-brand'
                    : 'border-transparent text-muted hover:text-foreground',
                )}
              >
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
      </div>

      {/* 순위 막대: 결정이 많은 순. 문장에 나온 대상은 함께 강조된다 */}
      <section aria-labelledby="cloud-title" className="flex flex-1 flex-col border-t pt-6">
        <h3 id="cloud-title" className="text-xs font-bold text-muted">
          {picking === 'system' ? t('topSystems') : t('topTechnologies')}
        </h3>
        {recent.isPending ? (
          <div aria-hidden className="mt-5 flex flex-wrap items-baseline gap-x-8 gap-y-4">
            {CLOUD_SKELETON.map((w) => (
              <Skeleton key={w} className={cn('h-6', w)} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="mt-4 text-sm text-muted">{t('noSuggestions')}</p>
        ) : (
          <ol
            style={{ '--rows': rows } as CSSProperties}
            className="mt-3 grid flex-1 gap-x-12 md:grid-flow-col md:grid-cols-2 md:[grid-template-rows:repeat(var(--rows),minmax(3rem,1fr))]"
          >
            {items.map((item, i) => {
              const on = current?.id === item.id
              return (
                <li key={`${picking}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => onPick({ kind: picking, id: item.id, name: item.name })}
                    onMouseEnter={() => {
                      setFeatured(i)
                      setPaused(true)
                    }}
                    onMouseLeave={() => setPaused(false)}
                    className="group grid h-full w-full grid-cols-[2.25rem_minmax(0,1fr)_auto] content-center items-baseline gap-x-3 rounded-lg px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="font-mono text-xs font-bold text-muted tabular-nums">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={cn(
                        'truncate text-base font-bold transition-colors',
                        on ? 'text-link' : 'text-foreground group-hover:text-link',
                      )}
                    >
                      {item.name}
                    </span>
                    <span className="text-xs text-muted tabular-nums">
                      {t('decisions', { count: item.count })}
                    </span>
                    {/* 건수만큼 차오르는 막대. 처음에는 0에서 차례로 늘어난다 */}
                    <span
                      aria-hidden
                      className="col-start-2 col-end-4 mt-2 block h-1 overflow-hidden rounded-full bg-surface-2"
                    >
                      <span
                        className={cn(
                          'block h-full rounded-full',
                          on ? 'bg-link' : 'bg-brand/25 group-hover:bg-link/60',
                        )}
                        style={{
                          width: grown ? `${Math.max(6, (item.count / max) * 100)}%` : '0%',
                          // 차오를 때만 차례로 늦추고, 강조 색은 바로 바뀐다
                          transition: `width 700ms cubic-bezier(.2,.8,.2,1) ${grown ? i * 70 : 0}ms, background-color 150ms`,
                        }}
                      />
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
