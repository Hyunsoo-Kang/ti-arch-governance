'use client'

import type { Schemas } from '@tig/api-client'
import { CheckCircle2, Flag, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'

type Stage = Schemas['StageProgressDto']
type Result = 'pass' | 'conditional'
const RESULTS: readonly Result[] = ['pass', 'conditional']
const REASON_MIN = 10

/**
 * 현재 단계 결정 패널(005 FR-017~FR-019): 결재 차례인 사람에게만 보인다.
 * 마지막 단계 승인은 결과(통과·조건부 통과)를 함께 고른다 — 열린 높음 지적사항이 있으면 통과 불가,
 * 열린 지적사항이 없으면 조건부 통과 불가(data-model `Review.result`).
 */
export function StageDecisionPanel({
  code,
  versionNo,
  stage,
  last,
  openFindings,
}: {
  code: string
  versionNo: number
  stage: Stage
  last: boolean
  openFindings: Schemas['SeverityCountsDto']
}) {
  const t = useTranslations('reviews.decision')
  const tr = useTranslations('reviews.result')
  const problem = useProblemMessage()
  const router = useRouter()
  const openTotal = openFindings.high + openFindings.medium + openFindings.low
  const allowed: Record<Result, boolean> = { pass: openFindings.high === 0, conditional: openTotal > 0 }
  const [result, setResult] = useState<Result | null>(
    allowed.pass && openTotal === 0 ? 'pass' : allowed.conditional ? 'conditional' : null,
  )
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [unresolved, setUnresolved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function decide(decision: 'approve' | 'reject', acknowledgeUnresolved = false) {
    setBusy(decision)
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/reviews/{code}/versions/{versionNo}/decisions', {
          params: { path: { code, versionNo } },
          body: {
            decision,
            ...(comment.trim() ? { comment: comment.trim() } : {}),
            ...(acknowledgeUnresolved ? { acknowledgeUnresolved } : {}),
            ...(decision === 'approve' && last && result ? { result } : {}),
          },
        }),
      )
      setUnresolved(false)
      router.refresh()
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'unresolved-comments') setUnresolved(true)
      else setError(problem(cause))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section
      aria-labelledby="stage-decision-title"
      className="flex flex-col gap-4 rounded-2xl border border-st-review/40 bg-st-review/[0.04] p-5"
    >
      <div>
        <h2 id="stage-decision-title" className="flex items-center gap-2 text-base font-black text-brand">
          <span aria-hidden className="relative flex size-2.5 shrink-0">
            <span className="absolute inset-0 rounded-full bg-st-review opacity-60 motion-safe:animate-ping" />
            <span className="relative size-2.5 rounded-full bg-st-review" />
          </span>
          {t('yourTurn')}
        </h2>
        <p className="mt-1 text-xs font-bold text-muted">
          {stage.order}. {stage.name}
        </p>
      </div>

      {last ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-bold">{t('final')}</legend>
          <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
            {RESULTS.map((value) => {
              const on = result === value
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={!allowed[value]}
                  onClick={() => setResult(value)}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                    on
                      ? value === 'pass'
                        ? 'border-st-accepted bg-st-accepted/10'
                        : 'border-st-needs bg-st-needs/12'
                      : 'bg-background hover:bg-surface-2',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 text-sm font-black',
                      value === 'pass' ? 'text-st-accepted' : 'text-st-needs',
                    )}
                  >
                    <Flag aria-hidden className="size-4" />
                    {tr(value)}
                  </span>
                  <span className="text-xs leading-relaxed text-muted">
                    {value === 'pass' ? t('passHint') : t('conditionalHint')}
                  </span>
                </button>
              )
            })}
          </div>
          {!allowed.conditional ? <p className="text-xs text-muted">{t('noOpenFindings')}</p> : null}
        </fieldset>
      ) : null}

      <label className="flex flex-col gap-1.5 text-sm font-bold" htmlFor="stage-decision-comment">
        {t('comment')}
        <textarea
          id="stage-decision-comment"
          rows={3}
          maxLength={2000}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 font-normal focus:border-primary focus:outline-none"
        />
      </label>

      {unresolved ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-st-needs/40 bg-st-needs/8 p-3 text-sm"
        >
          <p>{t('unresolved')}</p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy !== null}
              onClick={() => void decide('approve', true)}
            >
              {t('approve')}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setUnresolved(false)}>
              {t('cancel')}
            </Button>
          </div>
        </div>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          aria-busy={busy === 'approve'}
          disabled={busy !== null || (last && result === null)}
          onClick={() => void decide('approve')}
        >
          <CheckCircle2 aria-hidden className="size-4" />
          {busy === 'approve' ? t('submitting') : t('approve')}
        </Button>
        <Button
          type="button"
          variant="outline"
          aria-busy={busy === 'reject'}
          disabled={busy !== null || comment.trim().length < REASON_MIN}
          onClick={() => void decide('reject')}
          className="border-st-rejected/40 text-st-rejected hover:bg-st-rejected/8"
        >
          <XCircle aria-hidden className="size-4" />
          {busy === 'reject' ? t('submitting') : t('reject')}
        </Button>
      </div>
      <p className="text-xs text-muted">{t('rejectHint')}</p>
    </section>
  )
}
