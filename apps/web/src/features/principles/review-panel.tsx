'use client'

import type { Schemas } from '@tig/api-client'
import { CheckCircle2, Circle, Clock, RotateCcw, UserMinus, UserPlus, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatRelative } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { UserRef } from '@/shared/ui/user-ref'
import { ReviewerPicker } from './request-review-dialog'

type Version = Schemas['PrincipleVersionDto']
type Reviewer = Schemas['ReviewerDto']
const REASON_MIN = 10

const DECISION = {
  pending: { icon: Clock, tone: 'text-muted' },
  approved: { icon: CheckCircle2, tone: 'text-st-accepted' },
  rejected: { icon: XCircle, tone: 'text-st-rejected' },
} as const

function ReviewerRow({
  reviewer,
  divisionNames,
  removable,
  onRemove,
}: {
  reviewer: Reviewer
  divisionNames: Record<string, string>
  removable: boolean
  onRemove: () => void
}) {
  const t = useTranslations('principles.review')
  const meta = DECISION[reviewer.decision]
  const Icon = reviewer.removed ? Circle : meta.icon
  return (
    <li className={cn('flex items-start gap-3 py-3', reviewer.removed && 'opacity-50')}>
      <Icon
        aria-hidden
        className={cn('mt-0.5 size-5 shrink-0', reviewer.removed ? 'text-muted' : meta.tone)}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <UserRef user={reviewer.user} />
          <span className="text-xs text-muted">
            {reviewer.divisionCodes
              .map((d) => divisionNames[d] ?? (d === 'COMMON' ? t('common') : d))
              .join(' · ')}
          </span>
          <span className={cn('text-xs font-bold', reviewer.removed ? 'text-muted' : meta.tone)}>
            {reviewer.removed ? t('removed') : t(`decision.${reviewer.decision}`)}
          </span>
          {reviewer.decidedAt ? (
            <time className="text-xs text-muted" dateTime={reviewer.decidedAt}>
              {formatRelative(reviewer.decidedAt)}
            </time>
          ) : null}
        </div>
        {reviewer.comment ? <p className="mt-1 text-sm whitespace-pre-wrap">{reviewer.comment}</p> : null}
      </div>
      {removable ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRemove}
          aria-label={t('remove', { name: reviewer.user.name })}
        >
          <UserMinus aria-hidden className="size-4" />
        </Button>
      ) : null}
    </li>
  )
}

export function ReviewPanel({
  version,
  divisionNames,
}: {
  version: Version
  divisionNames: Record<string, string>
}) {
  const t = useTranslations('principles.review')
  const problem = useProblemMessage()
  const router = useRouter()
  const [comment, setComment] = useState('')
  const [unresolved, setUnresolved] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const request = version.reviewRequest
  const open = request?.status === 'open' ? request : null
  const active = open?.reviewers.filter((r) => !r.removed) ?? []
  const approved = active.filter((r) => r.decision === 'approved').length
  const path = { code: version.code, versionNo: version.versionNo }
  const canManage = version.permissions.manageReview

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      router.refresh()
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'unresolved-comments') {
        setUnresolved(Number(cause.problem?.errors?.[0]?.message ?? 1))
      } else setError(problem(cause))
    } finally {
      setBusy(false)
    }
  }

  const decide = (decision: 'approve' | 'reject', acknowledgeUnresolved = false) =>
    run(() =>
      unwrap(
        api.POST('/api/v1/principles/{code}/versions/{versionNo}/decisions', {
          params: { path },
          body: { decision, ...(comment.trim() ? { comment: comment.trim() } : {}), acknowledgeUnresolved },
        }),
      ),
    )

  return (
    <section aria-labelledby="review-title" className="flex flex-col gap-4 rounded-2xl border bg-surface p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="review-title" className="text-base font-black text-brand">
          {t('title')}
        </h2>
        {open ? (
          <span className="rounded-full bg-st-review/12 px-2.5 py-0.5 text-xs font-bold text-st-review">
            {t('progress', { approved, total: active.length })}
          </span>
        ) : null}
      </div>

      {request ? (
        <>
          <p className="text-xs text-muted">
            {t('requestedBy', { name: request.requestedBy.name, when: formatRelative(request.requestedAt) })}
            {request.status !== 'open' ? ` · ${t(`status.${request.status}`)}` : ''}
          </p>
          <ul className="divide-y">
            {request.reviewers.map((r) => (
              <ReviewerRow
                key={r.user.id}
                reviewer={r}
                divisionNames={divisionNames}
                removable={Boolean(open) && canManage && !r.removed && r.decision === 'pending'}
                onRemove={() =>
                  void run(() =>
                    unwrap(
                      api.DELETE(
                        '/api/v1/principles/{code}/versions/{versionNo}/review-request/reviewers/{userId}',
                        {
                          params: { path: { ...path, userId: r.user.id } },
                        },
                      ),
                    ),
                  )
                }
              />
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted">{t('none')}</p>
      )}

      {error ? <Alert tone="error">{error}</Alert> : null}

      {version.permissions.decide ? (
        <div className="flex flex-col gap-3 border-t pt-4">
          <label className="text-sm font-bold" htmlFor="review-comment">
            {t('commentLabel')}
          </label>
          <textarea
            id="review-comment"
            rows={3}
            maxLength={2000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder={t('commentPlaceholder')}
            className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 focus:border-primary focus:outline-none"
          />
          {unresolved !== null ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl border border-st-needs/40 bg-st-needs/8 p-3 text-sm"
            >
              <p>{t('unresolved', { count: unresolved })}</p>
              <div className="flex gap-2">
                <Button type="button" size="sm" disabled={busy} onClick={() => void decide('approve', true)}>
                  {t('approveAnyway')}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setUnresolved(null)}>
                  {t('cancel')}
                </Button>
              </div>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void decide('approve')}>
              <CheckCircle2 aria-hidden className="size-4" />
              {t('approve')}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || comment.trim().length < REASON_MIN}
              onClick={() => void decide('reject')}
              className="border-st-rejected/40 text-st-rejected hover:bg-st-rejected/8"
            >
              <XCircle aria-hidden className="size-4" />
              {t('reject')}
            </Button>
          </div>
          <p className="text-xs text-muted">{t('rejectHint', { min: REASON_MIN })}</p>
        </div>
      ) : null}

      {open && canManage ? (
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <ReviewerPicker
            version={version}
            divisionNames={divisionNames}
            mode="add"
            exclude={active.map((r) => r.user.id)}
            onDone={() => router.refresh()}
            trigger={
              <Button type="button" variant="outline" size="sm">
                <UserPlus aria-hidden className="size-4" />
                {t('add')}
              </Button>
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(() =>
                unwrap(
                  api.DELETE('/api/v1/principles/{code}/versions/{versionNo}/review-request', {
                    params: { path },
                  }),
                ),
              )
            }
          >
            <RotateCcw aria-hidden className="size-4" />
            {t('withdraw')}
          </Button>
        </div>
      ) : null}
    </section>
  )
}
