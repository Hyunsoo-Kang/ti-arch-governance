'use client'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import { listHref } from './dashboard/list-filters'

const SHOWN = 6

/**
 * 원칙·기준선 상세의 역조회 패널(006 FR-047): 이 원칙(또는 기준선 항목)을 근거로
 * 미준수·예외 승인 판정한 현재 승인 평가 수와 목록. 볼 수 없으면(권한 없음) 그리지 않는다.
 */
export function GroundJudgmentsPanel({
  code,
  items = [],
}: {
  code: string
  /** 기준선 자기 항목(번호·이름). 고르면 그 항목만 센다 */
  items?: { no: number; label: string }[]
}) {
  const t = useTranslations('compliance.views.grounds')
  const titleId = useId()
  const [itemNo, setItemNo] = useState<number | null>(null)
  const query = useQuery({
    queryKey: ['compliance-ground-judgments', code, itemNo],
    retry: false,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/compliance/grounds/{code}/judgments', {
          params: { path: { code }, query: itemNo === null ? {} : { itemNo } },
        }),
      ),
  })
  if (query.isError) return null
  const data = query.data
  const total = data ? data.noncompliant + data.exception : 0

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-2xl border bg-surface p-5">
      <h2 id={titleId} className="flex items-center gap-2 text-base font-black text-brand">
        <ClipboardCheck aria-hidden className="size-4" />
        {t('title')}
      </h2>
      {items.length > 0 ? (
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('item')}
          <select
            value={itemNo ?? ''}
            onChange={(event) => setItemNo(event.target.value ? Number(event.target.value) : null)}
            className="h-9 rounded-lg border bg-background px-2.5 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <option value="">{t('allItems')}</option>
            {items.map((item) => (
              <option key={item.no} value={item.no}>
                {`#${item.no} ${item.label}`}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {!data ? (
        <div aria-busy className="flex flex-col gap-2">
          <LoadingStatus />
          <Skeleton className="h-6 w-[180px]" />
          <Skeleton className="h-3 w-[140px] opacity-60" />
        </div>
      ) : (
        <>
          <p className="text-sm">
            {t.rich('summary', {
              count: total,
              n: (chunks) => (
                <span
                  className={cn(
                    'm-value-roll inline-block text-2xl font-black tabular-nums',
                    total > 0 ? 'text-st-rejected' : 'text-muted',
                  )}
                >
                  {chunks}
                </span>
              ),
            })}
          </p>
          {total > 0 ? (
            <p className="flex gap-3 text-xs text-muted">
              <span>{t('noncompliant', { count: data.noncompliant })}</span>
              <span>{t('exception', { count: data.exception })}</span>
            </p>
          ) : null}
          {data.items.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {data.items.slice(0, SHOWN).map((j) => (
                <li key={`${j.assessment.code}-${j.itemKey}`}>
                  <Link
                    href={`/compliance/${j.assessment.code}`}
                    className="group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-background"
                  >
                    <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                      {j.assessment.code} {j.itemKey}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{j.assessment.system.name}</span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold',
                        j.value === 'noncompliant'
                          ? 'bg-st-rejected/10 text-st-rejected'
                          : 'bg-st-waiver/12 text-st-waiver',
                      )}
                    >
                      {t(`value.${j.value}`)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {total > 0 ? (
            <Link
              href={listHref({ groundCode: code, groundItemNo: itemNo })}
              className="inline-flex items-center gap-1 self-start text-xs font-bold text-link hover:underline"
            >
              {t('all')}
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          ) : null}
        </>
      )}
    </section>
  )
}
