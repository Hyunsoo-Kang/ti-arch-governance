'use client'

import type { Schemas } from '@tig/api-client'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'

type Rating = NonNullable<Schemas['AiRequestDto']['feedback']>
const RATINGS = [
  ['helpful', ThumbsUp],
  ['not_helpful', ThumbsDown],
] as const

/** 권고 평가(FR-021): 도움됨/도움 안 됨과 의견. 다시 고칠 수 있다 */
export function Feedback({
  id,
  rating,
  comment,
}: {
  id: string
  rating: Rating | null
  comment: string | null
}) {
  const t = useTranslations('advisor.feedback')
  const problem = useProblemMessage()
  const [value, setValue] = useState<Rating | null>(rating)
  const [note, setNote] = useState(comment ?? '')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(next: Rating, text = note) {
    setValue(next)
    setError(null)
    try {
      await unwrap(
        api.PUT('/api/v1/advisor/requests/{id}/feedback', {
          params: { path: { id } },
          body: { rating: next, ...(text.trim() ? { comment: text.trim() } : {}) },
        }),
      )
      setSaved(true)
    } catch (cause) {
      setError(problem(cause))
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-bold text-foreground">{t('question')}</p>
      <div
        role="radiogroup"
        aria-label={t('question')}
        className="flex gap-1 rounded-full bg-background p-1 shadow-[inset_0_0_0_1px_var(--border)]"
      >
        {RATINGS.map(([key, Icon]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={value === key}
            onClick={() => void save(key)}
            className={cn(
              'inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-[background-color,color,transform] duration-200 active:scale-95 motion-reduce:transition-none',
              value === key
                ? key === 'helpful'
                  ? 'bg-st-accepted text-background'
                  : 'bg-foreground text-background'
                : 'text-muted hover:bg-surface-2 hover:text-foreground',
            )}
          >
            <Icon aria-hidden className={cn('size-4', value === key && 'm-bell-ring')} />
            {t(key)}
          </button>
        ))}
      </div>
      {value ? (
        <label className="flex flex-col gap-1.5 text-xs font-bold text-muted">
          {t('comment')}
          <textarea
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => {
              setNote(event.target.value)
              setSaved(false)
            }}
            className="w-full resize-y rounded-xl border bg-background px-3 py-2 text-sm font-normal text-foreground focus:border-primary focus:outline-none"
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="self-end"
            onClick={() => void save(value)}
          >
            {saved ? t('saved') : t('save')}
          </Button>
        </label>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}
