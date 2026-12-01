'use client'

import { Archive, FilePlus2, UserCog, X } from 'lucide-react'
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
import { AssigneesDialog } from './assignees-dialog'

const REASON_MIN = 10

/** 재평가(006 FR-038): 승인본을 복사해 새 버전 초안을 열고 판정 화면으로 간다 */
export function ReviseAssessmentButton({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('compliance.detail.lifecycle')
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
        aria-busy={busy}
        title={t('reviseLead')}
        onClick={() => {
          setBusy(true)
          setError(null)
          void unwrap(
            api.POST('/api/v1/compliance/assessments/{code}/revision', { params: { path: { code } } }),
          )
            .then(() => router.push(`/compliance/${code}/judge`))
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

/** 미승인 평가 폐기(006 FR-039): 시스템 부문 아키텍트가 사유(10자 이상)와 함께. 같은 (회차, 시스템)에 새 평가를 만들 수 있다 */
export function DiscardAssessmentDialog({ code, className }: { code: string; className?: string }) {
  const t = useTranslations('compliance.detail.lifecycle')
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
        api.POST('/api/v1/compliance/assessments/{code}/discard', {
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
              maxLength={2000}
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
              successLabel={t('discardConfirm')}
              disabled={length < REASON_MIN}
              className="bg-danger hover:bg-danger/90"
              onClick={() => void submit()}
            >
              {t('discardConfirm')}
            </LoadingButton>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 담당 변경(006 FR-009): 평가 담당·자가 점검 담당을 바꾸는 대화상자를 연다 */
export function ReassignButton({
  code,
  systemId,
  assessor,
  selfChecker,
}: {
  code: string
  systemId: string
  assessor: { id: string; name: string }
  selfChecker: { id: string; name: string } | null
}) {
  const t = useTranslations('compliance.detail.lifecycle')
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 self-start rounded-full px-2.5 text-xs text-link"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <UserCog aria-hidden className="size-3.5" />
        {t('reassign')}
      </Button>
      <AssigneesDialog
        code={code}
        systemId={systemId}
        assessor={assessor}
        selfChecker={selfChecker}
        open={open}
        onOpenChange={setOpen}
        onSaved={() => {
          setOpen(false)
          router.refresh()
        }}
      />
    </>
  )
}
