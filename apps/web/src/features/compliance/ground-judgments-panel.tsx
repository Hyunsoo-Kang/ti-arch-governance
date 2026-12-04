'use client'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { ApiError } from '@/shared/lib/api/problem'
import { cn } from '@/shared/lib/cn'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { QueryError } from '@/shared/ui/query-error'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import { listHref } from './dashboard/list-filters'
import { complianceQueries } from './queries'
import { routes } from '@/shared/lib/routes'

const SHOWN = 6
/** 볼 수 없는 근거(권한 없음·보이지 않는 초안)는 패널째 숨긴다 */
const HIDDEN: ReadonlySet<string> = new Set(['forbidden', 'not-found'])

/** 볼 수 없으면(권한 없음) 그리지 않는다. 그 밖의 실패는 다시 불러올 수 있게 보인다 */
export function GroundJudgmentsPanel({
  code,
  items = [],
}: {
  code: string
  /** 고르면 그 기준선 항목만 센다 */
  items?: { no: number; label: string }[]
}) {
  const t = useTranslations('compliance.views.grounds')
  const titleId = useId()
  const [itemNo, setItemNo] = useState<number | null>(null)
  const query = useQuery({ ...complianceQueries.groundJudgments(code, itemNo), retry: false })
  if (query.error instanceof ApiError && HIDDEN.has(query.error.code)) return null
  const data = query.data
  const total = data ? data.noncompliant + data.exception : 0

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-2xl border bg-surface p-5">
      <h2 id={titleId} className="flex items-center gap-2 text-base font-black text-brand">
        <ClipboardCheck aria-hidden className="size-4" />
        {t('title')}
      </h2>
      {items.length > 0 ? (
        <SpringDropdown
          size="sm"
          maxRows={8}
          label={t('item')}
          placeholder={t('allItems')}
          value={itemNo === null ? 'all' : String(itemNo)}
          options={[
            { value: 'all', label: t('allItems') },
            ...items.map((item) => ({ value: String(item.no), label: `#${item.no} ${item.label}` })),
          ]}
          onChange={(value) => setItemNo(value === 'all' ? null : Number(value))}
        />
      ) : null}
      {query.isError ? (
        <QueryError query={query} compact />
      ) : !data ? (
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
                    href={routes.compliance.detail(j.assessment.code)}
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
