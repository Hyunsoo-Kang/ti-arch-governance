'use client'

import { AlertTriangle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { type NeedsReviewArea, reviewApi } from './review-area'

/** 재검토 필요 원인과 재검토 완료(003 FR-016, 004 FR-022, 005 FR-027). 기준선·ADR·리뷰 공용 */
export function NeedsReviewPanel({
  area = 'baselines',
  code,
  versionNo,
  causes,
  canClear,
}: {
  area?: NeedsReviewArea
  code: string
  versionNo: number
  causes: string[]
  canClear: boolean
}) {
  const t = useTranslations(`${area}.detail.needsReview`)
  const problem = useProblemMessage()
  const router = useRouter()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <section
      aria-labelledby="needs-review-title"
      className="flex flex-col gap-3 rounded-2xl border border-st-needs/40 bg-st-needs/6 p-5"
    >
      <h2 id="needs-review-title" className="flex items-center gap-2 text-base font-black text-st-needs">
        <AlertTriangle aria-hidden className="size-4" />
        {t('title')}
      </h2>
      <p className="text-xs leading-relaxed text-muted">{t('lead')}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
        {causes.map((cause) => (
          <li key={cause}>{cause}</li>
        ))}
      </ul>
      {canClear ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs font-bold">
            {t('reason')}
            <textarea
              rows={2}
              maxLength={2000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm font-normal focus:border-primary focus:outline-none"
            />
            <span className="font-normal text-muted">{t('reasonHint')}</span>
          </label>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Button
            type="button"
            size="toolbar"
            className="self-start"
            disabled={busy || reason.trim().length < 10}
            onClick={() => {
              setBusy(true)
              setError(null)
              void reviewApi
                .clearNeedsReview(area, { code, versionNo }, reason.trim())
                .then(() => router.refresh())
                .catch((cause: unknown) => setError(problem(cause)))
                .finally(() => setBusy(false))
            }}
          >
            {t('submit')}
          </Button>
        </div>
      ) : null}
    </section>
  )
}
