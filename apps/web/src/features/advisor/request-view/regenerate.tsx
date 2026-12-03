'use client'

import { RefreshCw, X } from 'lucide-react'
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
import { advisorRoutes } from '../advisor-routes'

/** 다시 생성: 같은 요구사항으로 새 권고를 만들고 그 화면으로 간다 */
function useRegenerate(id: string) {
  const problem = useProblemMessage()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = () => {
    setBusy(true)
    setError(null)
    void unwrap(api.POST('/api/v1/advisor/requests/{id}/regenerate', { params: { path: { id } } }))
      .then((created) => router.push(advisorRoutes.request(created.id)))
      .catch((cause: unknown) => {
        setBusy(false)
        setError(problem(cause))
      })
  }
  return { run, busy, error }
}

export function Regenerate({
  id,
  label,
  primary = false,
  className,
}: {
  id: string
  label: string
  primary?: boolean
  className?: string
}) {
  const { run, busy, error } = useRegenerate(id)
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Button
        type="button"
        variant={primary ? 'primary' : 'outline'}
        className="shrink-0 rounded-full whitespace-nowrap"
        disabled={busy}
        onClick={run}
      >
        <RefreshCw aria-hidden className="size-4" />
        {label}
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}

/** 결과 화면 "다시 생성" 버튼의 확인(009 FR-013: AI 버튼은 사람 확인 흐름만 연다) */
export function RegenerateConfirm({
  id,
  open,
  onOpenChange,
}: {
  id: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('advisor.surface')
  const { run, busy, error } = useRegenerate(id)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('regenerateTitle')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('regenerateLead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="outline" className="rounded-full">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <Button type="button" className="rounded-full" disabled={busy} onClick={run}>
              <RefreshCw aria-hidden className="size-4" />
              {t('regenerateConfirm')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
