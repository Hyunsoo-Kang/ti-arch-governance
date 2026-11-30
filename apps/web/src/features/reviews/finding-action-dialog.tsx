'use client'

import type { Schemas } from '@tig/api-client'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { cleanLinks, type LinkItem, LinkListEditor } from './link-list-editor'

type Finding = Schemas['FindingDto']
export type FindingAction = Schemas['FindingTransitionDto']['action']

const NOTE_MIN = 10
const NOTE_MAX = 2000

/**
 * 지적사항 조치 대화상자(005 FR-023): 조치함(내용 10자 이상·증빙), 종결(의견 선택), 다시 열기·수용(사유 10자 이상).
 */
export function FindingActionDialog({
  code,
  finding,
  action,
  trigger,
  onDone,
}: {
  code: string
  finding: Finding
  action: FindingAction
  trigger: ReactNode
  onDone: (saved: Finding) => void
}) {
  const t = useTranslations('reviews.findings.actions')
  const tf = useTranslations('reviews.findings.form')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [evidence, setEvidence] = useState<LinkItem[]>([])
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const optional = action === 'close'
  const ready = optional || note.trim().length >= NOTE_MIN

  async function submit() {
    setState('loading')
    setError(null)
    try {
      const saved = await unwrap(
        api.POST('/api/v1/reviews/{code}/findings/{no}/transitions', {
          params: { path: { code, no: finding.no } },
          body: {
            action,
            ...(note.trim() ? { note: note.trim() } : {}),
            ...(action === 'resolve' ? { evidence: cleanLinks(evidence) } : {}),
          },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setNote('')
        setEvidence([])
        onDone(saved)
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
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-black text-brand">{t(action)}</Dialog.Title>
              <Dialog.Description className="mt-1 truncate text-sm text-muted">
                {`F-${finding.no} · ${finding.title}`}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={tf('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            {t(`note.${action}`)}
            <textarea
              rows={4}
              maxLength={NOTE_MAX}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 font-normal focus:border-primary focus:outline-none"
            />
            {!optional ? (
              <span className="text-xs font-medium text-muted tabular-nums">
                {t('noteCount', { n: note.trim().length, min: NOTE_MIN })}
              </span>
            ) : null}
          </label>
          {action === 'resolve' ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold">{t('evidence')}</span>
              <LinkListEditor
                value={evidence}
                max={10}
                disabled={false}
                compact
                addLabel={t('addEvidence')}
                onChange={setEvidence}
              />
            </div>
          ) : null}
          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t(action)}
            disabled={!ready}
            onClick={() => void submit()}
          >
            {t(action)}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
