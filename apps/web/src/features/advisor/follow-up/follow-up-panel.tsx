'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { FilePlus2 } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { QueryError } from '@/shared/ui/query-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { advisorQueries } from '../queries'
import { FollowUpBar } from '@/shared/ui/follow-up-bar'
import { STATE_META, STATE_ORDER } from '@/shared/lib/follow-up'

type Item = Schemas['FollowUpItemDto']

/** 처음에 보이는 항목 수 — 나머지는 펼친다 */
const SHOWN = 6

/**
 * 050 권고 이후: 이 권고가 남긴 정할 것(기술 판정·제안 방향·정해야 할 것)이 ADR로 결정됐는지.
 * ADR 상태는 볼 때마다 지금 것 — 승인·반려가 바로 보인다
 */
export function FollowUpPanel({
  requestId,
  onPick,
  onDraft,
}: {
  requestId: string
  /** 항목 문장을 누르면 결과 화면의 그 주장으로 */
  onPick: (key: string) => void
  /** ADR 초안 만들기(요청자만) — 고른 항목이 미리 선택된다 */
  onDraft?: ((keys: string[]) => void) | undefined
}) {
  const t = useTranslations('advisor.followUp')
  const query = useQuery(advisorQueries.followUp(requestId))
  const [all, setAll] = useState(false)
  if (query.isPending) return <Skeleton className="h-16 rounded-xl" />
  if (query.isError) return <QueryError query={query} compact />
  const { items, counts } = query.data
  if (items.length === 0) return <p className="text-xs leading-relaxed text-muted">{t('none')}</p>
  // 앞선 상태부터, 같은 상태 안에서는 권고에 나온 순서
  const sorted = [...items].sort((a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state))
  const shown = all ? sorted : sorted.slice(0, SHOWN)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-foreground">
          {t.rich('summary', {
            total: items.length,
            decided: counts.decided,
            b: (chunks) => <b className="text-lg font-black tabular-nums">{chunks}</b>,
          })}
        </p>
        <FollowUpBar counts={counts} label={t('barLabel', counts)} />
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
          {STATE_ORDER.filter((s) => counts[s] > 0).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span aria-hidden className={cn('size-2 rounded-full', STATE_META[s].dot)} />
              {t(`state.${s}`)} <span className="font-bold tabular-nums">{counts[s]}</span>
            </li>
          ))}
        </ul>
      </div>
      <ol className="flex flex-col divide-y divide-border/70">
        {shown.map((item, i) => (
          <FollowUpRow
            key={item.key}
            item={item}
            index={i}
            onPick={onPick}
            onDraft={item.state === 'open' ? onDraft : undefined}
          />
        ))}
      </ol>
      {sorted.length > SHOWN ? (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          aria-expanded={all}
          className="self-start text-xs font-bold text-primary hover:underline"
        >
          {all ? t('less') : t('more', { n: sorted.length - SHOWN })}
        </button>
      ) : null}
    </div>
  )
}

function FollowUpRow({
  item,
  index,
  onPick,
  onDraft,
}: {
  item: Item
  index: number
  onPick: (key: string) => void
  onDraft?: ((keys: string[]) => void) | undefined
}) {
  const t = useTranslations('advisor.followUp')
  const meta = STATE_META[item.state]
  return (
    <li
      className="m-rise flex gap-2.5 py-2.5 first:pt-0"
      style={{ '--d': `${index * 40}ms` } as CSSProperties}
    >
      <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', meta.dot)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <button
          type="button"
          onClick={() => onPick(item.key)}
          className="line-clamp-2 text-left text-xs leading-relaxed text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          {item.statement}
        </button>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
          <span className={cn('font-bold', meta.text)}>{t(`state.${item.state}`)}</span>
          <span className="text-muted">
            {item.key} · {item.technology ?? t(`section.${item.section}`)}
          </span>
          {item.adrs.map((adr) => (
            <Link
              key={adr.code}
              href={routes.adrs.detail(adr.code, adr.versionNo)}
              title={[
                adr.title,
                t(`adrState.${adr.state}`),
                adr.via === 'technology' ? t('viaTechnology') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              className={cn(
                'rounded-full bg-background px-2 py-0.5 font-mono font-bold hover:text-primary',
                adr.state === 'dropped' ? 'text-muted line-through' : 'text-foreground',
              )}
            >
              {adr.code}
              {adr.via === 'technology' ? (
                <span className="ml-1 font-sans font-normal text-muted">{t('related')}</span>
              ) : null}
            </Link>
          ))}
          {onDraft ? (
            <button
              type="button"
              onClick={() => onDraft([item.key])}
              className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-bold text-primary hover:bg-background focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <FilePlus2 aria-hidden className="size-3" />
              {t('draft')}
            </button>
          ) : null}
        </div>
      </div>
    </li>
  )
}
