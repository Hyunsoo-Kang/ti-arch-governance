'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown, FilePlus2, Landmark, Radar, Search } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useEffect, useState } from 'react'
import type { Schemas } from '@tig/api-client'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { ClearFiltersButton, EmptyState } from '@/shared/ui/empty-state'
import { FilterSelect } from '@/shared/ui/filter-select'
import { ListFooter } from '@/shared/ui/list-footer'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { QueryError } from '@/shared/ui/query-error'
import { LoadingStatus } from '@/shared/ui/skeleton'
import { GENERAL_HATCH, TIER_META, TierDot } from '../ground-tier'
import { advisorQueries, type GapsQuery } from '../queries'
import type { DivisionOption } from '../types'
import { barSegments, BAR_ORDER, draftTitle } from './gap-bar'

type ConcernGap = Schemas['ConcernGapDto']
type Window = '30' | '90' | '180' | '365'
type StageFilter = 'all' | 'presales' | 'rfp'

const WINDOWS: readonly Window[] = ['30', '90', '180', '365']
const ALL = 'all'
/** 줄마다 늦게 차오르는 간격 */
const STAGGER_MS = 45
/** 검색어 입력이 멈추고 이만큼 지나면 찾는다 */
const SEARCH_DEBOUNCE_MS = 300
const SEARCH_MAX = 60
/** 한 쪽에 보이는 관심사 수 */
const PAGE_SIZE = 10
const SKELETON_WIDTHS = ['w-[70%]', 'w-[52%]', 'w-[40%]', 'w-[31%]', 'w-[22%]']

/**
 * 048 사내 지식 공백 지도: AI 권고에서 사내 기록 근거 없이 반복해서 나온 관심사를 순위로.
 * 막대 길이 = 나온 권고 수, 칸 색 = 그때 받은 근거 등급. 펼치면 정해야 할 것과 초안 쓰기
 */
export function GapMap({
  divisions,
  canWritePrinciple,
  canWriteAdr,
}: {
  divisions: DivisionOption[]
  canWritePrinciple: boolean
  canWriteAdr: boolean
}) {
  const t = useTranslations('advisor.gaps')
  const tTier = useTranslations('advisor.tier')
  const [days, setDays] = useState<Window>('90')
  const [stage, setStage] = useState<StageFilter>(ALL)
  const [division, setDivision] = useState<string>(ALL)
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = draft.trim()
      if (next === q) return
      setQ(next)
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [draft, q])
  // 거르는 조건이 바뀌면 첫 쪽부터
  const filter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v)
      setPage(1)
    }
  const query: GapsQuery = {
    days: Number(days) as GapsQuery['days'],
    page,
    limit: PAGE_SIZE,
    ...(stage !== ALL ? { stage } : {}),
    ...(q ? { q } : {}),
    ...(division !== ALL ? { division: division as GapsQuery['division'] } : {}),
  }
  const gaps = useQuery({ ...advisorQueries.gaps(query), placeholderData: keepPreviousData })
  const data = gaps.data
  const nameOf = (code: string) =>
    divisions.find((d) => d.code === code)?.name ?? (code === 'NONE' ? t('noDivision') : code)
  const scoped = data?.scope ? divisions.filter((d) => data.scope?.includes(d.code)) : divisions
  const max = Math.max(1, data?.maxRequests ?? 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-72">
          <SpringyInput
            label={t('search')}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            size="sm"
            maxLength={SEARCH_MAX}
            value={draft}
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <FilterSelect
          label={t('window')}
          value={days}
          onChange={filter(setDays)}
          options={WINDOWS.map((w) => ({ value: w, label: t('days', { n: Number(w) }) }))}
        />
        <FilterSelect<StageFilter>
          label={t('stage')}
          value={stage}
          onChange={filter(setStage)}
          options={[
            { value: ALL, label: t('stageAll') },
            { value: 'presales', label: t('stagePresales') },
            { value: 'rfp', label: t('stageRfp') },
          ]}
        />
        {scoped.length > 1 ? (
          <FilterSelect
            label={t('division')}
            value={division}
            onChange={filter(setDivision)}
            options={[
              { value: ALL, label: t('divisionAll') },
              ...scoped.map((d) => ({ value: d.code, label: d.name })),
            ]}
          />
        ) : null}
      </div>

      {gaps.isError ? (
        <QueryError query={gaps} />
      ) : !data ? (
        <>
          <LoadingStatus />
          <ul aria-hidden className="flex flex-col gap-2">
            {SKELETON_WIDTHS.map((w) => (
              <li key={w} className="flex items-center gap-3 px-3 py-2.5">
                <span className="h-3 w-6 animate-pulse rounded bg-surface-2" />
                <span className="h-3 w-40 animate-pulse rounded bg-surface-2" />
                <span className={cn('h-3 animate-pulse rounded-full bg-surface-2', w)} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <Summary requests={data.requests} concerns={data.concerns} uncovered={data.uncovered} />
          {/* 다른 목록 화면처럼 테두리 상자 하나에 — 머리 줄이 범례 */}
          <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border bg-background">
            <Legend label={(tier) => tTier(`name.${tier}`)} />
            {data.items.length === 0 ? (
              data.q ? (
                <EmptyState
                  variant="filtered"
                  title={t('searchEmpty', { q: data.q })}
                  action={<ClearFiltersButton onClick={() => setDraft('')} />}
                />
              ) : (
                <EmptyState title={t('emptyTitle')} hint={t('emptyHint')} />
              )
            ) : (
              <ol className={cn('divide-y transition-opacity', gaps.isFetching && 'opacity-60')}>
                {data.items.map((gap, i) => (
                  <GapRow
                    key={`${days}-${stage}-${division}-${q}-${page}-${gap.name}`}
                    gap={gap}
                    rank={gap.rank}
                    delayIndex={i + 1}
                    max={max}
                    nameOf={nameOf}
                    canWritePrinciple={canWritePrinciple}
                    canWriteAdr={canWriteAdr}
                  />
                ))}
              </ol>
            )}
          </div>
          {data.total > 0 ? (
            <ListFooter
              total={data.total}
              totalLabel={t('total', { total: data.total })}
              rangeLabel={t('range', {
                from: (data.page - 1) * data.limit + 1,
                to: Math.min(data.page * data.limit, data.total),
              })}
              page={data.page}
              pageCount={Math.max(1, Math.ceil(data.total / data.limit))}
              onChange={setPage}
            />
          ) : null}
        </>
      )}
    </div>
  )
}

function Summary({
  requests,
  concerns,
  uncovered,
}: {
  requests: number
  concerns: number
  uncovered: number
}) {
  const t = useTranslations('advisor.gaps')
  const share = concerns > 0 ? uncovered / concerns : 0
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-surface px-4 py-3 sm:px-5">
      <div className="relative grid size-11 place-items-center">
        <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={r} className="fill-none stroke-surface-2" strokeWidth="7" />
          <circle
            cx="32"
            cy="32"
            r={r}
            className="fill-none stroke-st-draft transition-[stroke-dashoffset] duration-700 ease-out"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - share)}
          />
        </svg>
        <Radar aria-hidden className="size-4 text-muted" />
      </div>
      <p className="min-w-0 flex-1 text-sm leading-relaxed">
        <span className="text-xl font-black text-brand tabular-nums">{uncovered}</span>
        <span className="ml-1.5 font-bold">{t('uncovered', { total: concerns })}</span>
        <span className="mt-0.5 block text-xs text-muted">{t('basis', { n: requests })}</span>
      </p>
    </div>
  )
}

function Legend({ label }: { label: (tier: (typeof BAR_ORDER)[number]) => string }) {
  const t = useTranslations('advisor.gaps')
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b bg-surface/70 px-4 py-2.5 text-xs text-muted">
      <li className="font-medium">{t('barHint')}</li>
      {BAR_ORDER.map((tier) => (
        <li key={tier} className="flex items-center gap-1.5">
          <TierDot tier={tier} />
          {label(tier)}
        </li>
      ))}
    </ul>
  )
}

function GapRow({
  gap,
  rank,
  delayIndex,
  max,
  nameOf,
  canWritePrinciple,
  canWriteAdr,
}: {
  gap: ConcernGap
  rank: number
  delayIndex: number
  max: number
  nameOf: (code: string) => string
  canWritePrinciple: boolean
  canWriteAdr: boolean
}) {
  const t = useTranslations('advisor.gaps')
  const tTier = useTranslations('advisor.tier')
  const segments = barSegments(gap.tiers, gap.requests, max)
  const delay = { '--d': `${delayIndex * STAGGER_MS}ms` } as CSSProperties
  const covered = gap.tiers.internal > 0
  return (
    <li className="m-rise" style={delay}>
      <details className="group/gap transition-colors open:bg-surface hover:bg-surface/60">
        <summary className="grid cursor-pointer list-none grid-cols-[2rem_minmax(0,14rem)_1fr_auto] items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span className="font-mono text-xs font-black text-muted tabular-nums">
            {String(rank).padStart(2, '0')}
          </span>
          <span className="truncate text-sm font-bold" title={gap.name}>
            {gap.name}
          </span>
          {/* 바탕 막대를 두지 않는다 — 빈 칸이 뜻이 있는 색처럼 보인다. 길이가 곧 나온 권고 수 */}
          <span className="relative h-3" aria-hidden>
            <span className="m-wipe-right absolute inset-y-0 left-0 flex" style={{ ...delay, width: '100%' }}>
              {segments.map((s) => (
                <span
                  key={s.tier}
                  className={cn('h-full first:rounded-l-full last:rounded-r-full', TIER_META[s.tier].fill)}
                  style={{ width: `${s.width}%`, ...(s.tier === 'general' ? GENERAL_HATCH : {}) }}
                />
              ))}
            </span>
          </span>
          <span className="flex items-center gap-2 text-xs whitespace-nowrap">
            <span className={cn('font-bold tabular-nums', covered ? 'text-muted' : 'text-foreground')}>
              {t('gapOf', { gap: gap.gapRequests, total: gap.requests })}
            </span>
            {gap.openRequests > 0 ? (
              <span className="rounded-full bg-st-needs/12 px-2 py-0.5 font-bold text-st-needs">
                {t('open', { n: gap.openRequests })}
              </span>
            ) : null}
            <ChevronDown
              aria-hidden
              className="size-4 text-muted transition-transform group-open/gap:rotate-180"
            />
          </span>
        </summary>
        <span className="sr-only">
          {Object.entries(gap.tiers)
            .filter(([, n]) => n > 0)
            .map(([tier, n]) => `${tTier(`name.${tier}`)} ${n}`)
            .join(', ')}
        </span>
        <div className="m-row-expand grid gap-5 px-3 pt-1 pb-4 pl-[3.75rem] md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-xs font-black text-muted">{t('openItems')}</p>
            {gap.openItems.length > 0 ? (
              <ul className="flex flex-col gap-1.5 text-sm leading-relaxed">
                {gap.openItems.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-st-needs" />
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{t('noOpenItems')}</p>
            )}
            {canWritePrinciple || canWriteAdr ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {canWritePrinciple ? (
                  <Link
                    href={routes.principles.create(draftTitle(gap.name, 'principle'))}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90"
                  >
                    <Landmark aria-hidden className="size-3.5" />
                    {t('writePrinciple')}
                  </Link>
                ) : null}
                {canWriteAdr ? (
                  <Link
                    href={routes.adrs.create({ title: draftTitle(gap.name, 'adr') })}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold hover:border-primary/50 hover:text-brand"
                  >
                    <FilePlus2 aria-hidden className="size-3.5" />
                    {t('writeAdr')}
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex flex-col gap-1">
              <dt className="font-black text-muted">{t('where')}</dt>
              <dd className="flex flex-wrap gap-1.5">
                {gap.divisions.map((d) => (
                  <span key={d.code} className="rounded-full bg-surface-2 px-2 py-0.5">
                    {nameOf(d.code)} {d.count}
                  </span>
                ))}
                {gap.stages.presales > 0 ? (
                  <span className="rounded-full bg-st-needs/12 px-2 py-0.5 text-st-needs">
                    {t('stagePresales')} {gap.stages.presales}
                  </span>
                ) : null}
                {gap.stages.rfp > 0 ? (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-brand">
                    {t('stageRfp')} {gap.stages.rfp}
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-black text-muted">{t('lastSeen')}</dt>
              <dd>{formatKstDate(gap.lastSeenAt)}</dd>
            </div>
            {gap.links.length > 0 ? (
              <div className="flex flex-col gap-1">
                <dt className="font-black text-muted">{t('links')}</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {gap.links.map((l) => (
                    <Link
                      key={l.id}
                      href={routes.advisor.detail(l.id)}
                      className="rounded-full border px-2 py-0.5 font-mono hover:border-primary/50 hover:text-brand"
                    >
                      {l.displayId}
                    </Link>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </details>
    </li>
  )
}
