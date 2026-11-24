'use client'

import { useQuery } from '@tanstack/react-query'
import { Archive, CheckCircle2, GitBranch, History, type LucideIcon, Table2, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatKstDateTime, formatKstTime } from '@/shared/lib/datetime'
import { Alert } from '@/shared/ui/field'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'
const TARGET_KINDS = ['system', 'technology'] as const
const VIEWS = ['list', 'table'] as const

type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'
type EventKind = 'approved' | 'superseded' | 'deprecated'
export type TimelineTarget = { kind: 'system' | 'technology'; id: string; name: string }

const KIND: Record<EventKind, { icon: LucideIcon; tone: string; dot: string }> = {
  approved: { icon: CheckCircle2, tone: 'text-st-accepted', dot: 'bg-st-accepted' },
  superseded: { icon: GitBranch, tone: 'text-st-superseded', dot: 'bg-st-superseded' },
  deprecated: { icon: Archive, tone: 'text-st-deprecated', dot: 'bg-st-deprecated' },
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
  const [picking, setPicking] = useState<'system' | 'technology'>(initial?.kind ?? 'system')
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
  const list = events.data ?? []
  // 두 보기 모두 최신순(서버는 시간순으로 준다)
  const newest = [...list].reverse()
  const byDate = new Map<string, typeof list>()
  for (const event of newest) {
    const day = formatKstDate(event.at)
    byDate.set(day, [...(byDate.get(day) ?? []), event])
  }

  return (
    <div className="flex flex-col gap-5">
      {target ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex h-9 items-center gap-1 rounded-full border border-primary/40 bg-primary/6 pr-1 pl-3.5 text-[13px] font-bold text-link">
            {target.kind === 'system' ? t('system') : t('technology')} · {target.name}
            <button
              type="button"
              aria-label={t('clear')}
              onClick={() => setTarget(null)}
              className="grid size-7 place-items-center rounded-full hover:bg-primary/10"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
          {events.data ? (
            <span className="text-sm text-muted">{t('count', { count: list.length })}</span>
          ) : null}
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
      ) : (
        <section className="flex max-w-xl flex-col gap-4 rounded-2xl border bg-surface p-5">
          <p className="text-sm font-bold text-brand">{t('pick')}</p>
          <div role="radiogroup" aria-label={t('pick')} className="flex gap-2">
            {TARGET_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={picking === kind}
                onClick={() => setPicking(kind)}
                className={cn(
                  'h-9 rounded-full border px-4 text-sm font-bold transition-colors',
                  picking === kind
                    ? 'border-primary bg-primary text-white'
                    : 'bg-background hover:bg-surface-2',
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
                if (picked) setTarget({ kind: 'system', id: picked.id, name: picked.name })
              }}
            />
          ) : (
            <TechnologyCombobox
              value={null}
              categories={categories}
              disabled={false}
              label={t('pickTechnology')}
              onChange={(pick) => setTarget({ kind: 'technology', id: pick.id, name: pick.name })}
            />
          )}
        </section>
      )}

      {!target ? null : events.isPending ? (
        <div className="flex flex-col gap-6">
          <LoadingStatus label={t('loading')} />
          {[0, 1].map((group) => (
            <div key={group} aria-hidden className="flex flex-col gap-3">
              <Skeleton className="h-3 w-[88px]" />
              {[0, 1].map((row) => (
                <div key={row} className="flex items-center gap-3 border-l-2 border-surface-2 pl-5">
                  <Skeleton className="h-[22px] w-[56px]" />
                  <Skeleton className="h-3 w-[72px]" />
                  <Skeleton className={row ? 'h-3 w-[160px]' : 'h-3 w-[220px]'} />
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : events.error ? (
        <Alert tone="error">{problem(events.error)}</Alert>
      ) : list.length === 0 ? (
        <p className="rounded-2xl border bg-surface p-6 text-center text-sm text-muted">{t('empty')}</p>
      ) : view === 'list' ? (
        <ol className="flex flex-col gap-7">
          {[...byDate].map(([day, items]) => (
            <li key={day}>
              <p className="mb-2 pl-[4.75rem] font-mono text-xs font-bold text-muted">{day}</p>
              <ol>
                {items.map((event, index) => {
                  const { icon: Icon, tone, dot } = KIND[event.kind]
                  const last = index === items.length - 1
                  return (
                    <li
                      key={`${event.kind}-${event.code}-${event.versionNo ?? ''}`}
                      className="grid grid-cols-[3.5rem_1.25rem_minmax(0,1fr)] items-stretch gap-x-2"
                    >
                      <time
                        dateTime={event.at}
                        className="pt-[15px] text-right font-mono text-xs text-muted tabular-nums"
                      >
                        {formatKstTime(event.at)}
                      </time>
                      {/* 세로 선과 점: 같은 날 사건을 한 줄로 잇는다 */}
                      <span aria-hidden className="relative flex justify-center">
                        <span className={cn('absolute top-0 w-0.5 bg-border', last ? 'h-5' : 'h-full')} />
                        <span
                          className={cn('relative mt-[17px] size-3 rounded-full ring-4 ring-background', dot)}
                        />
                      </span>
                      <div className="mb-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border bg-background px-4 py-3">
                        <span
                          className={cn('inline-flex shrink-0 items-center gap-1 text-xs font-bold', tone)}
                        >
                          <Icon aria-hidden className="size-3.5" />
                          {t(`kind.${event.kind}`)}
                        </span>
                        <Link
                          href={`/adrs/${event.code}${event.versionNo ? `?v=${event.versionNo}` : ''}`}
                          className="shrink-0 font-mono text-xs font-bold text-link hover:underline"
                        >
                          {event.code}
                          {event.versionNo ? `@v${event.versionNo}` : ''}
                        </Link>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{event.title}</span>
                        {event.by ? (
                          <Link
                            href={`/adrs/${event.by}`}
                            className="shrink-0 text-xs font-bold text-link hover:underline"
                          >
                            {t('by', { code: event.by })}
                          </Link>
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
