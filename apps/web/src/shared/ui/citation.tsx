'use client'

import { Check, Copy } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { useCopied } from './use-copied'
import { NeedsReviewBadge, StatusBadge, type VersionStatus } from './status-badge'

export function Citation({
  citation,
  status,
  needsReview = false,
  copyText,
  className,
}: {
  citation: string
  copyText?: string
  status?: VersionStatus
  needsReview?: boolean
  className?: string
}) {
  const t = useTranslations('citation')
  const [copied, copy] = useCopied()

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-2', className)}>
      <button
        type="button"
        onClick={() => copy(copyText ?? citation)}
        aria-label={t('copy', { citation })}
        className="group inline-flex items-center gap-1.5 rounded-lg border bg-surface px-2 py-1 font-mono text-xs font-bold text-foreground transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        {citation}
        {copied ? (
          <Check aria-hidden className="m-check-pop size-3.5 text-st-accepted" />
        ) : (
          <Copy aria-hidden className="size-3.5 text-muted group-hover:text-primary" />
        )}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? t('copied') : ''}
      </span>
      {status ? <StatusBadge status={status} /> : null}
      {needsReview ? <NeedsReviewBadge /> : null}
    </span>
  )
}
