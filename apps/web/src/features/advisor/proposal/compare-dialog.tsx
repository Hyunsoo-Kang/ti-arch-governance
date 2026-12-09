'use client'

import { useQuery } from '@tanstack/react-query'
import { GitCompare } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { Skeleton } from '@/shared/ui/skeleton'
import { FollowupDialog, ItemStatusChip } from './followup-dialog'

const DRAFT = 'draft'

/** 055 판 비교: 확정판끼리 또는 확정판 ↔ 지금 초안. 장 판 번호·가정/질문 상태·추적표 상태 */
export function CompareDialog({ requestId, releases }: { requestId: string; releases: number[] }) {
  const t = useTranslations('advisor.proposal.followup')
  const [open, setOpen] = useState(false)
  const latest = releases[0] ?? 1
  const [from, setFrom] = useState(String(latest))
  const [to, setTo] = useState(DRAFT)
  const options = releases.map((n) => ({ value: String(n), label: `v${n}` }))
  return (
    <FollowupDialog
      open={open}
      onOpenChange={setOpen}
      wide
      title={t('compare.title')}
      description={t('compare.description')}
      trigger={
        <Button type="button" variant="ghost" size="sm" className="rounded-full">
          <GitCompare aria-hidden className="size-3.5" />
          {t('compare.open')}
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
        <FilterSelect label={t('compare.from')} value={from} options={options} onChange={setFrom} />
        →
        <FilterSelect
          label={t('compare.to')}
          value={to}
          options={[{ value: DRAFT, label: t('release.draft') }, ...options]}
          onChange={setTo}
        />
      </div>
      {open ? (
        <Comparison requestId={requestId} from={Number(from)} to={to === DRAFT ? null : Number(to)} />
      ) : null}
    </FollowupDialog>
  )
}

function Comparison({ requestId, from, to }: { requestId: string; from: number; to: number | null }) {
  const t = useTranslations('advisor.proposal.followup')
  const tm = useTranslations('advisor.proposal.matrix.status')
  const problem = useProblemMessage()
  const query = useQuery({
    queryKey: ['advisor-proposal-compare', requestId, from, to],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/advisor/requests/{id}/proposal/compare', {
          params: { path: { id: requestId }, query: to === null ? { from } : { from, to } },
        }),
      ),
  })
  if (query.isPending) return <Skeleton className="h-40 rounded-xl" />
  if (!query.data) return <Alert tone="error">{problem(query.error)}</Alert>
  const c = query.data
  const changed = c.sections.filter((s) => s.changed)
  return (
    <div className="flex flex-col gap-5 text-sm">
      <section className="flex flex-col gap-2">
        <h3 className="font-black">
          {t('compare.sections')} <span className="text-muted tabular-nums">{changed.length}</span>
        </h3>
        <ul className="flex flex-col divide-y rounded-xl border">
          {c.sections.map((s) => (
            <li key={s.key} className={cn('flex items-center gap-3 px-3 py-2', !s.changed && 'text-muted')}>
              <span className="min-w-0 flex-1 truncate font-bold">{s.title}</span>
              <span className="font-mono text-xs tabular-nums">
                {s.from === null ? '—' : t('revision', { n: s.from })} →{' '}
                {s.to === null ? '—' : t('revision', { n: s.to })}
              </span>
              {s.changed ? (
                <span className="rounded-full bg-st-needs/12 px-2 py-0.5 text-[11px] font-bold text-st-needs">
                  {t('compare.changed')}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="font-black">{t('compare.items')}</h3>
        {c.items.length === 0 ? <p className="text-muted">{t('compare.noChange')}</p> : null}
        <ul className="flex flex-col gap-1.5">
          {c.items.map((i) => (
            <li key={i.key} className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-black text-muted">{i.key}</span>
              <ItemStatusChip status={i.from} label={t(`status.${i.from}`)} />→
              <ItemStatusChip status={i.to} label={t(`status.${i.to}`)} />
              {i.contentChanged && i.from === i.to ? (
                <span className="text-xs text-muted">{t('compare.contentChanged')}</span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="font-black">{t('compare.matrix')}</h3>
        {c.matrix.length === 0 ? <p className="text-muted">{t('compare.noChange')}</p> : null}
        <ul className="flex flex-col gap-1.5">
          {c.matrix.map((m) => (
            <li key={m.requirementId} className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-black">{m.requirementId}</span>
              <span className="min-w-0 flex-1 truncate">{m.title}</span>
              <span className="text-xs text-muted">
                {m.from ? tm(m.from as 'met') : '—'} → {m.to ? tm(m.to as 'met') : '—'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
