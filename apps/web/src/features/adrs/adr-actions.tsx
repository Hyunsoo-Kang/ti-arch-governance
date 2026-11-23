'use client'

import { GitBranch, Undo2, UserCheck, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'

const REASON_MIN = 10

/** 이 ADR을 대체하는 새 초안을 만들고 편집기로 간다(004 FR-012) */
export function SupersedeButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('adrs.detail')
  const problem = useProblemMessage()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <span className="flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        className={className}
        onClick={() => {
          setBusy(true)
          setError(null)
          void unwrap(api.POST('/api/v1/adrs/{code}/supersede-draft', { params: { path: { code } } }))
            .then((created) => router.push(`/adrs/${created.code}/edit`))
            .catch((cause: unknown) => {
              setError(problem(cause))
              setBusy(false)
            })
        }}
      >
        <GitBranch aria-hidden strokeWidth={1.75} className="size-4" />
        {t('supersede')}
      </Button>
      {error ? <span className="text-xs text-white">{error}</span> : null}
    </span>
  )
}

/** 제안을 아키텍트가 담당자로 넘겨받는다(ADR-0021) */
export function TakeoverButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('adrs.editor.proposal')
  const problem = useProblemMessage()
  const router = useRouter()
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  return (
    <span className="flex flex-col gap-1">
      <LoadingButton
        type="button"
        state={state}
        successLabel={t('taken')}
        className={className}
        onClick={() => {
          setState('loading')
          setError(null)
          void unwrap(api.POST('/api/v1/adrs/{code}/takeover', { params: { path: { code } } }))
            .then(() => {
              setState('success')
              router.refresh()
            })
            .catch((cause: unknown) => {
              setState('idle')
              setError(problem(cause))
            })
        }}
      >
        <UserCheck aria-hidden className="size-4" />
        {t('takeover')}
      </LoadingButton>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </span>
  )
}

/** 제안을 사유와 함께 돌려보낸다(폐기 + 작성자 알림, ADR-0021) */
export function ReturnProposalDialog({ code }: { code: string }) {
  const t = useTranslations('adrs.editor.proposal')
  const problem = useProblemMessage()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="outline" size="toolbar">
          <Undo2 aria-hidden className="size-4" />
          {t('return')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('returnTitle')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">{t('returnLead')}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <label className="flex flex-col gap-1 text-xs font-bold">
            {t('reason')}
            <textarea
              rows={3}
              maxLength={2000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={cn(
                'w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm font-normal focus:border-primary focus:outline-none',
              )}
            />
          </label>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t('submit')}
            disabled={reason.trim().length < REASON_MIN}
            onClick={() => {
              setState('loading')
              setError(null)
              void unwrap(
                api.POST('/api/v1/adrs/{code}/proposal-return', {
                  params: { path: { code } },
                  body: { reason: reason.trim() },
                }),
              )
                .then(() => {
                  setState('success')
                  setOpen(false)
                  router.refresh()
                })
                .catch((cause: unknown) => {
                  setState('idle')
                  setError(problem(cause))
                })
            }}
          >
            {t('submit')}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
