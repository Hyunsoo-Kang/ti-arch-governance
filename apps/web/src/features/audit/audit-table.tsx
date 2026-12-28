'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ChevronRight, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { QueryError } from '@/shared/ui/query-error'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { auditDiff } from './audit-diff'
import { AuditFilters } from './audit-filters'
import { type Kind, type Period, periodStart } from './audit-period'
import { SkeletonRows } from '@/shared/ui/skeleton'
import { ListFooter } from '@/shared/ui/list-footer'
import { routes, withQuery } from '@/shared/lib/routes'
import { auditQueries } from './queries'
import { ClearFiltersButton, EmptyRow } from '@/shared/ui/empty-state'

type Entry = Schemas['AuditEntryDto']

const TONES: Record<string, string> = {
  auth: 'bg-st-review/12 text-st-review',
  role: 'bg-st-superseded/12 text-st-superseded',
  user: 'bg-st-accepted/12 text-st-accepted',
  artifact: 'bg-st-needs/14 text-st-needs',
  principle: 'bg-st-waiver/12 text-st-waiver',
  taxonomy: 'bg-st-draft/12 text-st-draft',
  baseline: 'bg-st-accepted/12 text-st-accepted',
  technology: 'bg-st-draft/12 text-st-draft',
  adr: 'bg-primary/10 text-link',
  system: 'bg-st-draft/12 text-st-draft',
  rev: 'bg-st-review/12 text-st-review',
  review: 'bg-st-accepted/12 text-st-accepted',
  review_finding: 'bg-st-needs/14 text-st-needs',
  review_gate: 'bg-st-superseded/12 text-st-superseded',
  review_checklist: 'bg-st-superseded/12 text-st-superseded',
  review_approval_line: 'bg-st-superseded/12 text-st-superseded',
  review_cycle: 'bg-st-waiver/12 text-st-waiver',
  cmp: 'bg-st-review/12 text-st-review',
  cmp_assessment: 'bg-st-accepted/12 text-st-accepted',
  cmp_action: 'bg-st-needs/14 text-st-needs',
  cmp_campaign: 'bg-st-waiver/12 text-st-waiver',
  cmp_template: 'bg-st-superseded/12 text-st-superseded',
  cmp_approval_line: 'bg-st-superseded/12 text-st-superseded',
  advisor: 'bg-primary/10 text-link',
  chat: 'bg-primary/10 text-link',
  project: 'bg-st-accepted/12 text-st-accepted',
}

function urlOf(period: Period, kind: Kind, actor: string): string {
  return withQuery(routes.admin.audit(), {
    period: period === 'week' ? null : period,
    kind: kind === 'all' ? null : kind,
    actor,
  })
}

function useActionLabel() {
  const t = useTranslations('audit.actions')
  return (action: string) => {
    const key = action.replaceAll('.', '_')
    return t.has(key) ? t(key) : action
  }
}

function ActionBadge({ action }: { action: string }) {
  const label = useActionLabel()
  const tone = TONES[action.split('.')[0] ?? ''] ?? 'bg-surface-2 text-muted'
  return (
    <span
      className={cn('inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-xs font-bold', tone)}
    >
      <span className="truncate">{label(action)}</span>
    </span>
  )
}

function Actor({ entry }: { entry: Entry }) {
  const t = useTranslations('audit')
  const name = entry.actor
    ? entry.actor.active
      ? entry.actor.name
      : t('inactiveActor')
    : (entry.actorEmail ?? t('system'))
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden
        data-initial={name.slice(0, 1)}
        className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-black text-link before:content-[attr(data-initial)]"
      />
      <span className="min-w-0">
        <span className="block truncate font-bold text-foreground">{name}</span>
        {entry.actor && entry.actorEmail ? (
          <span className="block truncate text-xs text-muted">{entry.actorEmail}</span>
        ) : null}
      </span>
    </span>
  )
}

export function AuditTable({
  initialPeriod,
  initialKind,
  initialActor,
}: {
  initialPeriod: Period
  initialKind: Kind
  initialActor: string
}) {
  const t = useTranslations('audit')
  const label = useActionLabel()
  const te = useTranslations('emptyState')
  const [period, setPeriod] = useState(initialPeriod)
  const [kind, setKind] = useState(initialKind)
  const [actor, setActor] = useState(initialActor)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Entry | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'audit')
  const [from] = useState(() => periodStart(initialPeriod))
  const start = period === initialPeriod ? from : periodStart(period)

  const query = useQuery({
    ...auditQueries.page({ period, start, kind, actor, page, limit }),
    enabled: limit !== null,
    placeholderData: keepPreviousData,
  })
  const data = query.data

  useEffect(() => {
    window.history.replaceState(null, '', urlOf(period, kind, actor))
  }, [period, kind, actor])

  const restart = () => setPage(1)
  const filtered = period !== 'week' || kind !== 'all' || actor !== ''
  const pageCount = data ? Math.max(1, Math.ceil(data.total / (limit ?? 10))) : 1
  const rowFrom = data && data.total > 0 ? (data.page - 1) * (limit ?? 10) + 1 : 0
  const rowTo = data ? Math.min(data.total, rowFrom + data.items.length - 1) : 0
  const diff = selected ? auditDiff(selected.before, selected.after) : []

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <AuditFilters
        period={period}
        kind={kind}
        actor={actor}
        onPeriod={(next) => {
          setPeriod(next)
          restart()
        }}
        onKind={(next) => {
          setKind(next)
          restart()
        }}
        onActor={(next) => {
          setActor(next)
          restart()
        }}
      />

      <div
        ref={boxRef}
        className="relative overflow-x-auto rounded-xl border bg-background lg:min-h-0 lg:flex-1 lg:overflow-hidden"
      >
        {query.isFetching && data ? (
          <span aria-hidden className="m-progress absolute inset-x-0 top-0 z-10 h-0.5 bg-primary" />
        ) : null}
        <table className="w-full min-w-[760px] table-fixed text-left text-sm" aria-busy={query.isFetching}>
          <thead className="border-b bg-surface text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="w-44 px-5 font-medium">
                {t('columns.time')}
              </th>
              <th scope="col" className="w-[26%] px-5 font-medium">
                {t('columns.actor')}
              </th>
              <th scope="col" className="w-[24%] px-5 font-medium">
                {t('columns.action')}
              </th>
              <th scope="col" className="px-5 font-medium">
                {t('columns.target')}
              </th>
              <th scope="col" className="w-10">
                <span className="sr-only">{t('open')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {query.isError ? (
              <tr>
                <td colSpan={5} className="p-0">
                  <QueryError query={query} />
                </td>
              </tr>
            ) : !data || query.isPlaceholderData ? (
              <SkeletonRows
                rows={limit ?? 0}
                columns={[
                  { kind: 'text', className: 'px-5', widths: ['w-[116px]'] },
                  { kind: 'avatar', className: 'px-5' },
                  { kind: 'badge', className: 'px-5', widths: ['w-[52px]', 'w-[88px]', 'w-[74px]'] },
                  { kind: 'text', className: 'px-5', widths: ['w-[290px]', 'w-[48px]', 'w-[128px]'] },
                  { kind: 'icon', className: 'px-2' },
                ]}
                rowStyle={rowStyle}
              />
            ) : data.items.length === 0 ? (
              <EmptyRow
                colSpan={5}
                minHeight={rowStyle && limit ? rowStyle.height * limit : undefined}
                variant={filtered ? 'filtered' : 'empty'}
                title={t('empty')}
                hint={filtered ? te('filteredHint') : undefined}
                action={
                  filtered ? (
                    <ClearFiltersButton
                      onClick={() => {
                        setPeriod('week')
                        setKind('all')
                        setActor('')
                        restart()
                      }}
                    />
                  ) : undefined
                }
              />
            ) : (
              data.items.map((entry) => (
                <tr
                  key={entry.id}
                  className="group relative h-14 transition-colors hover:bg-surface"
                  style={rowStyle}
                >
                  <td className="px-5 font-mono text-xs text-muted tabular-nums">
                    <button
                      type="button"
                      onClick={() => setSelected(entry)}
                      aria-label={t('openEntry', {
                        action: label(entry.action),
                        time: formatKstDateTime(entry.occurredAt),
                      })}
                      className="text-left after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      {formatKstDateTime(entry.occurredAt)}
                    </button>
                  </td>
                  <td className="px-5">
                    <Actor entry={entry} />
                  </td>
                  <td className="px-5">
                    <ActionBadge action={entry.action} />
                  </td>
                  <td className="truncate px-5 text-muted">
                    <span className="text-xs">{entry.targetType}</span>
                    {entry.targetId ? (
                      <span className="ml-2 font-mono text-xs font-bold text-foreground">
                        {entry.targetId}
                      </span>
                    ) : null}
                  </td>
                  <td className="pr-4 text-muted">
                    <ChevronRight
                      aria-hidden
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ListFooter
        total={data ? data.total : null}
        totalLabel={t('total', { total: data?.total ?? 0 })}
        rangeLabel={t('range', { from: rowFrom, to: rowTo })}
        page={page}
        pageCount={pageCount}
        onChange={setPage}
      />

      <Dialog.Root open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/40 backdrop-blur-[2px]" />
          <Dialog.Content className="m-sheet-in fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-background shadow-[0_0_60px_-10px_rgb(5_20_105/0.4)] focus:outline-none">
            {selected ? (
              <>
                <div className="flex items-start justify-between gap-4 border-b px-6 py-5">
                  <div className="min-w-0">
                    <ActionBadge action={selected.action} />
                    <Dialog.Title className="mt-2 text-lg font-black text-brand">
                      {label(selected.action)}
                    </Dialog.Title>
                    <Dialog.Description className="mt-0.5 font-mono text-xs text-muted">
                      {formatKstDateTime(selected.occurredAt)} · {selected.action}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close
                    aria-label={t('close')}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
                  >
                    <X aria-hidden className="size-4" />
                  </Dialog.Close>
                </div>
                <div className="grid flex-1 content-start gap-6 overflow-y-auto px-6 py-5">
                  <dl className="grid grid-cols-[88px_1fr] gap-x-4 gap-y-3 text-sm">
                    <dt className="text-muted">{t('columns.actor')}</dt>
                    <dd>
                      <Actor entry={selected} />
                    </dd>
                    <dt className="text-muted">{t('columns.target')}</dt>
                    <dd className="font-mono text-xs break-all text-foreground">
                      {selected.targetType}
                      {selected.targetId ? ` · ${selected.targetId}` : ''}
                    </dd>
                    {selected.targetType === 'ai_request' && selected.targetId ? (
                      <>
                        <dt className="text-muted">{t('aiTrace')}</dt>
                        <dd>
                          <Link
                            href={routes.advisor.detail(selected.targetId)}
                            className="text-xs font-bold text-link hover:underline"
                          >
                            {t('openAiRequest')}
                          </Link>
                        </dd>
                      </>
                    ) : null}
                    <dt className="text-muted">{t('trace')}</dt>
                    <dd className="font-mono text-xs break-all text-muted">{selected.traceId}</dd>
                  </dl>
                  <section aria-labelledby="audit-diff">
                    <h3 id="audit-diff" className="text-sm font-black text-foreground">
                      {t('diff')}
                    </h3>
                    {diff.length === 0 ? (
                      <p className="mt-2 text-sm text-muted">{t('noDiff')}</p>
                    ) : (
                      <table className="mt-3 w-full table-fixed overflow-hidden rounded-xl border text-left text-xs">
                        <thead className="bg-surface-2 text-muted">
                          <tr>
                            <th scope="col" className="w-28 px-3 py-2 font-bold">
                              {t('field')}
                            </th>
                            <th scope="col" className="px-3 py-2 font-bold">
                              {t('before')}
                            </th>
                            <th scope="col" className="px-3 py-2 font-bold">
                              {t('after')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {diff.map((row) => (
                            <tr key={row.key} className={row.changed ? 'bg-amber-500/6' : undefined}>
                              <th
                                scope="row"
                                className="px-3 py-2 align-top font-mono font-bold text-foreground"
                              >
                                {row.key}
                              </th>
                              <td className="px-3 py-2 align-top font-mono break-all text-muted">
                                {row.before ?? '—'}
                              </td>
                              <td
                                className={cn(
                                  'px-3 py-2 align-top font-mono break-all',
                                  row.changed ? 'font-bold text-foreground' : 'text-muted',
                                )}
                              >
                                {row.after ?? '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </section>
                </div>
              </>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
