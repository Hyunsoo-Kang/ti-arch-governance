'use client'

import { AlertTriangle, Play, Rocket } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'

export function TargetsActionBar({
  isDraft,
  dirty,
  missing,
  targetCount,
  remaining,
  pending,
  state,
  onSave,
  onStart,
  onAdd,
}: {
  isDraft: boolean
  dirty: boolean
  missing: number
  targetCount: number
  remaining: number
  pending: number
  state: LoadingState
  onSave: () => void
  onStart: () => void
  onAdd: () => void
}) {
  const t = useTranslations('compliance.campaigns.targets')
  return (
    <div
      className={cn(
        'z-10 flex flex-wrap items-center gap-3 rounded-2xl border p-3 pl-4 backdrop-blur transition-all duration-500',
        dirty ? 'sticky bottom-4 border-primary/40 bg-surface/95 shadow-card' : 'bg-surface/70',
      )}
    >
      <span className="relative flex size-2.5">
        {dirty ? (
          <span className="absolute inset-0 rounded-full bg-st-review motion-safe:animate-ping" />
        ) : null}
        <span className={cn('relative size-2.5 rounded-full', dirty ? 'bg-st-review' : 'bg-st-accepted')} />
      </span>
      <span className="min-w-0 flex-1 text-xs font-bold text-muted">
        {missing > 0 ? (
          <span className="inline-flex items-center gap-1 text-st-needs">
            <AlertTriangle aria-hidden className="size-3.5" />
            {t('missingAssessor', { n: missing })}
          </span>
        ) : dirty ? (
          t('unsaved')
        ) : isDraft && targetCount > 0 ? (
          t('startHint', { count: targetCount })
        ) : (
          t('upToDate')
        )}
      </span>
      {isDraft ? (
        <>
          <div className="w-36">
            <LoadingButton
              type="button"
              state={state}
              successLabel={t('saved')}
              disabled={!dirty || missing > 0 || state !== 'idle'}
              onClick={onSave}
              className="h-10"
            >
              {t('save')}
            </LoadingButton>
          </div>
          <Button
            type="button"
            className="h-10 rounded-full"
            disabled={dirty || targetCount === 0 || state !== 'idle'}
            title={dirty ? t('startNeedsSave') : targetCount === 0 ? t('startNeedsTargets') : undefined}
            onClick={onStart}
          >
            <Rocket aria-hidden className="size-4" />
            {t('start')}
          </Button>
        </>
      ) : (
        <>
          {remaining > 0 && !dirty ? (
            <Button type="button" variant="outline" className="h-10 rounded-full" onClick={onStart}>
              <Play aria-hidden className="size-4" />
              {t('createRemaining')}
            </Button>
          ) : null}
          <Button
            type="button"
            className="h-10 rounded-full"
            disabled={!dirty || missing > 0}
            onClick={onAdd}
          >
            <Rocket aria-hidden className="size-4" />
            {t('add', { n: pending })}
          </Button>
        </>
      )}
    </div>
  )
}
