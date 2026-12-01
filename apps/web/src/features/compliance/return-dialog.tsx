'use client'

import { Undo2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useId, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'

const REASON_MIN = 10
const REASON_MAX = 2000

/**
 * 보완 요청(T037, FR-011): 제출된 자가 점검을 사유(10자 이상)와 함께 자가 점검 담당에게 돌려보낸다.
 */
export function ReturnDialog({
  code,
  versionNo,
  onDone,
}: {
  code: string
  versionNo: number
  onDone: () => void
}) {
  const t = useTranslations('compliance.editor.return')
  const problem = useProblemMessage()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const length = reason.trim().length
  const valid = length >= REASON_MIN && length <= REASON_MAX

  async function submit() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check/return', {
          params: { path: { code, versionNo } },
          body: { reason: reason.trim() },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setReason('')
        onDone()
      }, 600)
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
        <Button type="button" size="sm" variant="outline" className="rounded-full">
          <Undo2 aria-hidden className="size-4" />
          {t('trigger')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('lead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (valid && state === 'idle') void submit()
            }}
          >
            <label htmlFor={id} className="flex flex-col gap-1.5 text-sm font-bold">
              {t('reason')}
              <textarea
                id={id}
                rows={4}
                required
                maxLength={REASON_MAX}
                value={reason}
                aria-describedby={`${id}-hint`}
                aria-invalid={(length > 0 && !valid) || undefined}
                onChange={(event) => setReason(event.target.value)}
                className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-[13px] font-normal leading-relaxed outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
              />
            </label>
            <p
              id={`${id}-hint`}
              className={cn(
                '-mt-2 text-xs tabular-nums',
                length > 0 && !valid ? 'text-st-needs' : 'text-muted',
              )}
            >
              {t('hint', { count: length, min: REASON_MIN })}
            </p>
            {error ? <Alert tone="error">{error}</Alert> : null}
            <LoadingButton type="submit" state={state} successLabel={t('done')} disabled={!valid}>
              <Undo2 aria-hidden className="size-4" />
              {t('submit')}
            </LoadingButton>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
