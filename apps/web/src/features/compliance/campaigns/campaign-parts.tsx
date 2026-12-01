'use client'

import { CircleDashed, Lock, PlayCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { daysLeft, liveCounts, STAGE_TONE } from './campaign-filters'

type CampaignStatus = 'draft' | 'open' | 'closed'

const STATUS_STYLE: Record<CampaignStatus, { icon: typeof Lock; tone: string }> = {
  draft: { icon: CircleDashed, tone: 'text-st-draft' },
  open: { icon: PlayCircle, tone: 'text-st-review' },
  closed: { icon: Lock, tone: 'text-st-superseded' },
}

export function CampaignStatusBadge({ status, className }: { status: CampaignStatus; className?: string }) {
  const t = useTranslations('compliance.campaigns.status')
  const { icon: Icon, tone } = STATUS_STYLE[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-current/30 px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tone,
        className,
      )}
    >
      <Icon aria-hidden className={cn('size-3.5', status === 'open' && 'motion-safe:animate-pulse')} />
      {t(status)}
    </span>
  )
}

/** 마감 표시: 날짜 + D-n(진행 중일 때만). 지나면 경고색 */
export function DueLabel({ dueOn, status }: { dueOn: string; status: CampaignStatus }) {
  const t = useTranslations('compliance.campaigns')
  const left = daysLeft(dueOn)
  return (
    <span className="inline-flex flex-col items-end leading-tight">
      <span className="font-mono text-xs text-muted tabular-nums">{dueOn.slice(0, 10)}</span>
      {status === 'open' ? (
        <span
          className={cn(
            'text-[11px] font-black tabular-nums',
            left < 0 ? 'text-st-rejected' : left <= 7 ? 'text-st-needs' : 'text-muted',
          )}
        >
          {left < 0 ? t('overdue') : left === 0 ? t('dToday') : t('dDay', { n: left })}
        </span>
      ) : null}
    </span>
  )
}

/**
 * 단계별 진행 띠: 단계 건수를 이어 붙인 막대. 처음 그릴 때 왼쪽에서 차오른다.
 * 그래픽은 숨기고 같은 내용을 글로 알린다(aria-label).
 */
export function ProgressStrip({
  progress,
  className,
  thick = false,
}: {
  progress: Record<string, number>
  className?: string
  thick?: boolean
}) {
  const t = useTranslations('compliance.campaigns')
  const ts = useTranslations('compliance.campaigns.stage')
  const { counts, total, done } = liveCounts(progress)
  const [grown, setGrown] = useState(false)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setGrown(true))
    return () => window.cancelAnimationFrame(id)
  }, [])
  const shown = counts.filter((c) => c.n > 0 && c.stage !== 'superseded' && c.stage !== 'discarded')
  const label =
    total === 0
      ? t('noAssessments')
      : `${t('approvedOf', { approved: done, total })} · ${shown.map((c) => `${ts(c.stage)} ${c.n}`).join(', ')}`
  return (
    <span role="img" aria-label={label} className={cn('flex min-w-0 flex-col gap-1', className)}>
      <span
        aria-hidden
        className={cn('flex w-full overflow-hidden rounded-full bg-surface-2', thick ? 'h-3' : 'h-1.5')}
      >
        {shown.map((c, i) => (
          <span
            key={c.stage}
            className={cn(
              'h-full transition-[width] duration-700 ease-[cubic-bezier(.22,1,.36,1)]',
              STAGE_TONE[c.stage].bar,
              i > 0 && 'border-l border-background/60',
            )}
            style={{ width: grown ? `${(c.n / total) * 100}%` : '0%', transitionDelay: `${i * 90}ms` }}
          />
        ))}
      </span>
      {thick ? null : (
        <span aria-hidden className="truncate text-[11px] text-muted tabular-nums">
          {total === 0 ? t('noAssessments') : t('approvedOf', { approved: done, total })}
        </span>
      )}
    </span>
  )
}
