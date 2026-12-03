'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'
import { CAMPAIGN_STATUSES, type CampaignFilters, campaignUrlOf } from './campaign-filters'
import { CampaignStatusBadge, DueLabel, ProgressStrip } from './campaign-parts'
import { complianceQueries } from '../queries'
import { routes } from '@/shared/lib/routes'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'

export function CampaignList({
  initial,
  divisions,
}: {
  initial: CampaignFilters
  divisions: { code: string; name: string }[]
}) {
  const t = useTranslations('compliance.campaigns')
  const te = useTranslations('emptyState')
  const problem = useProblemMessage()
  const [filters, setFilters] = useState(initial)
  const set = (patch: Partial<CampaignFilters>) => setFilters((f) => ({ ...f, page: 1, ...patch }))
  const filtered = filters.status !== 'all' || filters.division !== 'all'

  useEffect(() => {
    window.history.replaceState(null, '', campaignUrlOf(filters))
  }, [filters])

  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'cmp-campaigns')
  const pageSize = limit ?? 10
  const query = { status: filters.status, division: filters.division }
  const list = useQuery({ ...complianceQueries.campaigns(query), placeholderData: keepPreviousData })
  const shownFor = useRef(query)
  if (list.data && !list.isPlaceholderData) shownFor.current = query
  const loading =
    !list.isError &&
    (limit === null ||
      list.isPending ||
      (list.isPlaceholderData &&
        (shownFor.current.status !== query.status || shownFor.current.division !== query.division)))
  const all = list.data ?? []
  const total = all.length
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(filters.page, pageCount)
  const items = loading ? [] : all.slice((page - 1) * pageSize, page * pageSize)
  const from = total > 0 ? (page - 1) * pageSize + 1 : 0
  const to = Math.min(total, page * pageSize)
  const divisionName = (code: string) => divisions.find((d) => d.code === code)?.name ?? code

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect
          label={t('filter.status')}
          value={filters.status}
          options={CAMPAIGN_STATUSES.map((v) => ({
            value: v,
            label: v === 'all' ? t('all') : t(`status.${v}`),
          }))}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label={t('filter.division')}
          value={filters.division}
          options={[
            { value: 'all', label: t('all') },
            ...divisions.map((d) => ({ value: d.code, label: d.name })),
          ]}
          onChange={(division) => set({ division })}
        />
      </div>

      <div
        ref={boxRef}
        className="flex flex-col overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1"
      >
        <table className="w-full table-fixed text-[13px]">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="px-4 py-2.5 font-medium">
                {t('col.name')}
              </th>
              <th scope="col" className="hidden w-40 px-4 py-2.5 font-medium md:table-cell">
                {t('col.divisions')}
              </th>
              <th scope="col" className="hidden w-48 px-4 py-2.5 font-medium lg:table-cell">
                {t('col.progress')}
              </th>
              <th scope="col" className="w-28 px-4 py-2.5 font-medium">
                {t('col.status')}
              </th>
              <th scope="col" className="hidden w-28 px-4 py-2.5 text-right font-medium sm:table-cell">
                {t('col.due')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                rowStyle={rowStyle}
                columns={[
                  'title',
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[72px]', 'w-[110px]'] },
                  { kind: 'text', className: 'hidden lg:table-cell', widths: ['w-[150px]'] },
                  'badge',
                  { kind: 'date', className: 'hidden sm:table-cell' },
                ]}
              />
            ) : null}
            {items.map((c) => (
              <tr key={c.id} className="relative h-14 transition-colors hover:bg-surface" style={rowStyle}>
                <td className="px-4 py-2">
                  <Link
                    href={routes.compliance.campaign(c.id)}
                    className="block truncate font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                  >
                    {c.name}
                  </Link>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {c.template.versionNo
                      ? t('templateVersion', { name: c.template.name, n: c.template.versionNo })
                      : c.template.name}
                    {' · '}
                    {t('targetsCount', { n: c.targetCount })}
                  </span>
                </td>
                <td className="hidden truncate px-4 py-3 md:table-cell">
                  <span className="flex flex-wrap gap-1">
                    {c.divisionCodes.map((code) => (
                      <span
                        key={code}
                        className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-foreground"
                      >
                        {divisionName(code)}
                      </span>
                    ))}
                  </span>
                </td>
                <td className="hidden px-4 py-3 lg:table-cell">
                  <ProgressStrip progress={c.progress} />
                </td>
                <td className="px-4 py-2">
                  <CampaignStatusBadge status={c.status} />
                </td>
                <td className="hidden px-4 py-2 text-right sm:table-cell">
                  <DueLabel dueOn={c.dueOn} status={c.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus label={t('loading')} />
        ) : list.error ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(list.error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            variant={filtered ? 'filtered' : 'empty'}
            title={t('empty')}
            hint={filtered ? te('filteredHint') : undefined}
            action={
              filtered ? (
                <ClearFiltersButton
                  onClick={() => {
                    setFilters({ ...filters, status: 'all', division: 'all', page: 1 })
                  }}
                />
              ) : undefined
            }
          />
        ) : null}
      </div>
      <ListFooter
        total={list.data ? total : null}
        totalLabel={t('total', { total })}
        rangeLabel={t('range', { from, to })}
        page={page}
        pageCount={pageCount}
        onChange={(p) => setFilters((f) => ({ ...f, page: p }))}
      />
    </div>
  )
}
