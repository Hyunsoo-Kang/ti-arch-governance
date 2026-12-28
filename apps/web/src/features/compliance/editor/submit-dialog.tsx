'use client'

import type { Schemas } from '@tig/api-client'
import { Send, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'

type NotReadyProblem = Schemas['CmpReadinessItemDto']

export function SubmitDialog({
  code,
  versionNo,
  unanswered,
  pending,
  beforeOpen,
  onProblems,
  onDone,
}: {
  code: string
  versionNo: number
  unanswered: number
  pending: string[]
  /** 열기 전 저장. false면 열지 않는다(저장 실패·충돌) */
  beforeOpen: () => Promise<boolean>
  onProblems: (keys: string[]) => void
  onDone: () => void
}) {
  const t = useTranslations('compliance.editor.self')
  const problemMessage = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState<NotReadyProblem[]>([])

  async function submit() {
    setState('loading')
    setError(null)
    setProblems([])
    try {
      await unwrap(
        api.POST('/api/v1/compliance/assessments/{code}/versions/{versionNo}/self-check/submission', {
          params: { path: { code, versionNo } },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        onDone()
      }, 700)
    } catch (cause) {
      setState('idle')
      const list =
        cause instanceof ApiError && cause.code === 'not-ready'
          ? ((cause.problem?.['problems'] ?? []) as NotReadyProblem[])
          : []
      setProblems(list)
      setError(problemMessage(cause))
      onProblems([...new Set(list.flatMap((p) => p.itemKeys ?? []))])
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setOpen(false)
          setError(null)
          setProblems([])
          return
        }
        void beforeOpen().then((saved) => saved && setOpen(true))
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" size="sm" className="ml-auto rounded-full">
          <Send aria-hidden className="size-4" />
          {t('submit')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('submitTitle')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('submitLead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          {unanswered > 0 ? <Alert tone="error">{t('unanswered', { count: unanswered })}</Alert> : null}
          {pending.length > 0 ? (
            <Alert tone="error">{t('pendingInvalid', { keys: pending.join(', ') })}</Alert>
          ) : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          {problems.length > 0 ? (
            <ul className="flex flex-col gap-2 text-sm">
              {problems.map((p) => (
                <li key={p.code} className="flex flex-col gap-1 rounded-lg border border-st-needs/40 p-3">
                  <span className="font-bold text-st-needs">{p.message}</span>
                  {p.itemKeys && p.itemKeys.length > 0 ? (
                    <span className="flex flex-wrap gap-1.5">
                      {p.itemKeys.map((key) => (
                        <a
                          key={key}
                          href={`#item-${key}`}
                          onClick={() => setOpen(false)}
                          className="rounded-full border px-2 py-0.5 font-mono text-xs font-bold hover:border-primary hover:text-primary"
                        >
                          {key}
                        </a>
                      ))}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t('submitted')}
            disabled={pending.length > 0}
            onClick={() => void submit()}
          >
            <Send aria-hidden className="size-4" />
            {t('submitConfirm')}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
