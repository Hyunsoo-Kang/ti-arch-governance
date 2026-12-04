'use client'

import { REASON_MAX, REASON_MIN } from '@tig/rules'

import { GitBranch, Undo2, UserCheck, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { routes } from '@/shared/lib/routes'
import { useSubmit } from '@/shared/lib/use-submit'

export function SupersedeButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('adrs.detail')
  const router = useRouter()
  const submit = useSubmit()
  return (
    <span className="flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        // 성공하면 편집 화면으로 넘어가는 동안에도 다시 누르지 못하게 둔다
        disabled={submit.state !== 'idle'}
        className={className}
        onClick={() =>
          void submit.run(async () => {
            const created = await unwrap(
              api.POST('/api/v1/adrs/{code}/supersede-draft', { params: { path: { code } } }),
            )
            router.push(routes.adrs.edit(created.code))
          })
        }
      >
        <GitBranch aria-hidden strokeWidth={1.75} className="size-4" />
        {t('supersede')}
      </Button>
      {submit.error ? <span className="text-xs text-white">{submit.error}</span> : null}
    </span>
  )
}

/** 머리 영역 버튼이라 폭이 움직이지 않는 일반 버튼을 쓴다 */
export function TakeoverButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('adrs.editor.proposal')
  const router = useRouter()
  const submit = useSubmit()
  return (
    <span className="flex flex-col gap-1">
      <Button
        type="button"
        disabled={submit.busy}
        aria-busy={submit.busy}
        className={className}
        onClick={() =>
          void submit.run(async () => {
            await unwrap(api.POST('/api/v1/adrs/{code}/takeover', { params: { path: { code } } }))
            router.refresh()
          })
        }
      >
        <UserCheck aria-hidden className="size-4" />
        {t('takeover')}
      </Button>
      {submit.error ? <span className="text-xs text-white">{submit.error}</span> : null}
    </span>
  )
}

export function ReturnProposalDialog({ code }: { code: string }) {
  const t = useTranslations('adrs.editor.proposal')
  const router = useRouter()
  const submit = useSubmit()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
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
              maxLength={REASON_MAX}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={cn(
                'w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm font-normal focus:border-primary focus:outline-none',
              )}
            />
          </label>
          {submit.error ? <Alert tone="error">{submit.error}</Alert> : null}
          <LoadingButton
            type="button"
            state={submit.state}
            successLabel={t('submit')}
            disabled={reason.trim().length < REASON_MIN}
            onClick={() =>
              void submit.run(async () => {
                await unwrap(
                  api.POST('/api/v1/adrs/{code}/proposal-return', {
                    params: { path: { code } },
                    body: { reason: reason.trim() },
                  }),
                )
                setOpen(false)
                router.refresh()
              })
            }
          >
            {t('submit')}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
