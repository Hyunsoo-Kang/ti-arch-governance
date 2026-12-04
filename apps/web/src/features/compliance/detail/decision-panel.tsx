'use client'

import { REASON_MAX, REASON_MIN } from '@tig/rules'

import type { Schemas } from '@tig/api-client'
import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { ApprovalRail } from './approval-rail'
import { StageReassignDialog, WithdrawRequestButton } from './request-dialog'
import { withdrawReturnStage } from './withdraw-target'

type Detail = Schemas['AssessmentDetailDto']
type Stage = Schemas['CmpStageProgressDto']

/**
 * 결재 동작은 결재 중인 최신 버전에 건다. 마지막 단계 승인이 409 assessment-stale로 막히면 결재가
 * 평가 담당에게 돌아가므로, 그 안내는 결정 패널이 사라진 뒤에도 이 구역에 남는다.
 */
export function AssessmentApproval({ detail }: { detail: Detail }) {
  const t = useTranslations('compliance.detail.rail')
  const router = useRouter()
  const refresh = () => router.refresh()
  const [stale, setStale] = useState(false)
  const latest = detail.versions?.at(-1)
  const inReview = latest?.status === 'in_review'
  const versionNo = detail.latestVersionNo ?? latest?.versionNo ?? detail.versionNo
  const manage = inReview && (detail.permissions?.manageRequest ?? false)
  const current = detail.stages.find((s) => s.decision === 'pending')
  const holders = detail.stages.flatMap((s) => (s.reviewer ? [s.reviewer.id] : []))

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-labelledby="cmp-approval-rail-title"
        className="flex flex-col gap-5 rounded-2xl border bg-surface p-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="cmp-approval-rail-title" className="text-base font-black text-brand">
            {t('title')}
          </h2>
          {inReview ? (
            <span className="text-xs text-muted tabular-nums">
              {t('progress', { n: current?.order ?? detail.stageCount, total: detail.stageCount })}
            </span>
          ) : null}
          {manage ? (
            <span className="ml-auto">
              <WithdrawRequestButton
                code={detail.code}
                versionNo={versionNo}
                returnsTo={withdrawReturnStage({ hasSelfChecker: Boolean(detail.selfChecker) })}
                onDone={refresh}
              />
            </span>
          ) : null}
        </div>
        {stale ? <StaleNotice onRefresh={refresh} /> : null}
        <ApprovalRail
          stages={detail.stages}
          label={t('title')}
          stageAction={
            manage
              ? (stage) =>
                  stage.decision === 'pending' || stage.decision === 'waiting' ? (
                    <StageReassignDialog
                      code={detail.code}
                      versionNo={versionNo}
                      stage={stage}
                      takenIds={holders.filter((id) => id !== stage.reviewer?.id)}
                      onDone={refresh}
                    />
                  ) : null
              : undefined
          }
        />
      </section>

      {inReview && current && detail.permissions?.decide ? (
        <DecisionPanel
          key={`${versionNo}:${current.order}`}
          code={detail.code}
          versionNo={versionNo}
          stage={current}
          last={current.order === detail.stageCount}
          onStale={() => {
            setStale(true)
            refresh()
          }}
        />
      ) : null}
    </div>
  )
}

function StaleNotice({ onRefresh }: { onRefresh: () => void }) {
  const t = useTranslations('compliance.detail.decision')
  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-xl border border-st-needs/50 bg-st-needs/8 p-4 text-sm"
    >
      <p className="font-black text-st-needs">{t('staleTitle')}</p>
      <p className="leading-relaxed">{t('staleLead')}</p>
      <Button type="button" size="sm" variant="outline" className="self-start" onClick={onRefresh}>
        <RefreshCw aria-hidden className="size-4" />
        {t('refresh')}
      </Button>
    </div>
  )
}

function DecisionPanel({
  code,
  versionNo,
  stage,
  last,
  onStale,
}: {
  code: string
  versionNo: number
  stage: Stage
  last: boolean
  onStale: () => void
}) {
  const t = useTranslations('compliance.detail.decision')
  const problem = useProblemMessage()
  const router = useRouter()
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [unresolved, setUnresolved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function decide(decision: 'approve' | 'reject', acknowledgeUnresolved = false) {
    setBusy(decision)
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/compliance/assessments/{code}/versions/{versionNo}/decisions', {
          params: { path: { code, versionNo } },
          body: {
            decision,
            ...(comment.trim() ? { comment: comment.trim() } : {}),
            ...(acknowledgeUnresolved ? { acknowledgeUnresolved } : {}),
          },
        }),
      )
      setUnresolved(false)
      router.refresh()
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'unresolved-comments') setUnresolved(true)
      else if (cause instanceof ApiError && cause.code === 'assessment-stale') onStale()
      else setError(problem(cause))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section
      aria-labelledby="cmp-decision-title"
      className="flex flex-col gap-4 rounded-2xl border border-st-review/40 bg-st-review/[0.04] p-5"
    >
      <div>
        <h2 id="cmp-decision-title" className="flex items-center gap-2 text-base font-black text-brand">
          <span aria-hidden className="relative flex size-2.5 shrink-0">
            <span className="absolute inset-0 rounded-full bg-st-review opacity-60 motion-safe:animate-ping" />
            <span className="relative size-2.5 rounded-full bg-st-review" />
          </span>
          {t('yourTurn')}
        </h2>
        <p className="mt-1 text-xs font-bold text-muted">
          {stage.order}. {stage.name}
        </p>
        {last ? <p className="mt-2 text-xs leading-relaxed text-muted">{t('lastHint')}</p> : null}
      </div>

      <label className="flex flex-col gap-1.5 text-sm font-bold" htmlFor="cmp-decision-comment">
        {t('comment')}
        <textarea
          id="cmp-decision-comment"
          rows={3}
          maxLength={REASON_MAX}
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
          disabled={busy !== null}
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
