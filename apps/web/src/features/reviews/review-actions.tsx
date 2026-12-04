'use client'

import { REASON_MAX, REASON_MIN } from '@tig/rules'

import { Archive, FilePlus2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { routes } from '@/shared/lib/routes'

/** 승인본을 복사해 새 버전 초안을 열고 그 편집 화면으로 간다 */
export function ReviseReviewButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('reviews.actions')
  const problem = useProblemMessage()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        className={className}
        disabled={busy}
        title={t('reviseLead')}
        onClick={() => {
          setBusy(true)
          setError(null)
          void unwrap(api.POST('/api/v1/reviews/{code}/revision', { params: { path: { code } } }))
            .then((draft) => router.push(routes.reviews.edit(code, draft.versionNo)))
            .catch((cause: unknown) => {
              setError(problem(cause))
              setBusy(false)
            })
        }}
      >
        <FilePlus2 aria-hidden strokeWidth={1.75} className="size-4" />
        {busy ? t('revising') : t('revise')}
      </Button>
      {error ? (
        <span role="alert" className="max-w-64 text-xs font-bold text-white">
          {error}
        </span>
      ) : null}
    </span>
  )
}

/** 시스템 부문 아키텍트가 사유와 함께 폐기한다. 같은 (회차, 게이트)로 다시 만들 수 있다 */
export function DiscardReviewDialog({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('reviews.actions')
  const problem = useProblemMessage()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const length = reason.trim().length

  async function submit() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/reviews/{code}/discard', {
          params: { path: { code } },
          body: { reason: reason.trim() },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setReason('')
        router.refresh()
      }, 450)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setError(null)
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" variant="outline" className={className}>
          <Archive aria-hidden strokeWidth={1.75} className="size-4" />
          {t('discard')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-black text-brand">{t('discardTitle')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('discardLead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            {t('reason')}
            <textarea
              rows={3}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 font-normal focus:border-primary focus:outline-none"
            />
            <span className="text-xs font-medium text-muted tabular-nums">
              {t('reasonCount', { n: length, min: REASON_MIN })}
            </span>
          </label>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="ghost">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <LoadingButton
              type="button"
              state={state}
              successLabel={t('confirm')}
              disabled={length < REASON_MIN}
              className="bg-danger hover:bg-danger/90"
              onClick={() => void submit()}
            >
              {t('confirm')}
            </LoadingButton>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
