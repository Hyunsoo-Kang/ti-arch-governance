'use client'

import type { Schemas } from '@tig/api-client'
import { Archive, RotateCcw, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SAVED_FLASH_MS } from '../project-limits'
import { useSetProjectStatus } from '../queries'

const EFFECTS = {
  close: ['pickers', 'signals', 'list', 'kept'],
  reopen: ['pickers', 'signals', 'list'],
} as const

/** 프로젝트 종료·다시 진행(015). 바뀌는 것을 먼저 보여 주고 확인을 받는다 */
export function ProjectStatusButton({ project }: { project: Schemas['ProjectDto'] }) {
  const t = useTranslations('projects.statusChange')
  const problem = useProblemMessage()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const change = useSetProjectStatus(project)
  const mode = project.status === 'active' ? 'close' : 'reopen'
  const Icon = mode === 'close' ? Archive : RotateCcw

  async function confirm() {
    setState('loading')
    setError(null)
    try {
      await change.mutateAsync(mode === 'close' ? 'closed' : 'active')
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        setOpen(false)
        router.refresh()
      }, SAVED_FLASH_MS)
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
        <Button variant="outline" className="shrink-0 rounded-full whitespace-nowrap">
          <Icon aria-hidden className="size-4" />
          {t(`${mode}.action`)}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t(`${mode}.title`)}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t(`${mode}.lead`, { name: project.name })}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('dismiss')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <ul className="flex flex-col gap-2 rounded-xl bg-background p-4 text-sm leading-relaxed text-foreground">
            {EFFECTS[mode].map((effect) => (
              <li key={effect} className="flex gap-2">
                <Icon aria-hidden className="mt-1 size-3.5 shrink-0 text-muted" />
                {t(`${mode}.effects.${effect}`)}
              </li>
            ))}
          </ul>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="outline" className="rounded-full">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <div className="w-40">
              <LoadingButton
                type="button"
                state={state}
                successLabel={t(`${mode}.done`)}
                disabled={state !== 'idle'}
                onClick={() => void confirm()}
              >
                {t(`${mode}.confirm`)}
              </LoadingButton>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
