'use client'

import { useQuery } from '@tanstack/react-query'
import { Check, Send, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SkeletonList } from '@/shared/ui/skeleton'

/**
 * 단계별 결재자 지정(005 FR-016): 결재선 단계마다 후보 중 한 명. 한 사람은 한 단계만 맡는다.
 */
export function StageRequestDialog({
  code,
  versionNo,
  etag,
  trigger,
  beforeOpen,
  onDone,
}: {
  code: string
  versionNo: number
  etag?: string
  trigger: ReactNode
  beforeOpen?: () => Promise<unknown>
  onDone: () => void
}) {
  const t = useTranslations('reviews.request')
  const ts = useTranslations('reviews.stage')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<Record<number, string>>({})
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const stages = useQuery({
    queryKey: ['stage-candidates', code, versionNo],
    enabled: open,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/reviews/{code}/versions/{versionNo}/stage-candidates', {
          params: { path: { code, versionNo } },
        }),
      ),
  })
  const list = stages.data ?? []
  const ready = list.length > 0 && list.every((s) => picked[s.order])

  async function submit() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/reviews/{code}/versions/{versionNo}/review-request', {
          params: { path: { code, versionNo }, header: etag ? { 'If-Match': etag } : {} },
          body: { stages: list.map((s) => ({ order: s.order, userId: picked[s.order] ?? '' })) },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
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
        if (!next) {
          setOpen(false)
          setError(null)
          return
        }
        void (beforeOpen?.() ?? Promise.resolve()).then(() => setOpen(true))
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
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

          {stages.isPending ? (
            <SkeletonList rows={3} itemClassName="p-3" />
          ) : (
            <ol className="relative flex flex-col gap-4">
              <span aria-hidden className="absolute top-4 bottom-4 left-4 w-0.5 bg-surface-2" />
              {list.map((stage) => {
                const chosen = picked[stage.order]
                const elsewhere = new Set(
                  Object.entries(picked)
                    .filter(([order]) => Number(order) !== stage.order)
                    .map(([, id]) => id),
                )
                return (
                  <li key={stage.order} className="relative flex gap-3">
                    <span
                      className={cn(
                        'relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-sm font-black transition-colors duration-300',
                        chosen ? 'bg-primary text-white' : 'bg-background text-muted ring-1 ring-surface-2',
                      )}
                    >
                      {chosen ? <Check aria-hidden className="size-4" strokeWidth={3} /> : stage.order}
                    </span>
                    <fieldset className="min-w-0 flex-1">
                      <legend className="text-sm font-black text-brand">
                        {stage.name}
                        <span className="ml-2 text-xs font-medium text-muted">
                          {stage.area ?? ts('anyArea')}
                        </span>
                      </legend>
                      {stage.candidates.length === 0 ? (
                        <p className="mt-2 text-xs font-bold text-danger">{t('none')}</p>
                      ) : (
                        <div
                          role="radiogroup"
                          aria-label={t('pick', { stage: stage.name })}
                          className="mt-2 flex flex-wrap gap-1.5"
                        >
                          {stage.candidates.map((c) => {
                            const on = chosen === c.id
                            const taken = elsewhere.has(c.id)
                            return (
                              <button
                                key={c.id}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                disabled={taken}
                                title={taken ? t('alreadyPicked') : undefined}
                                onClick={() => setPicked((p) => ({ ...p, [stage.order]: c.id }))}
                                className={cn(
                                  'h-8 rounded-full border px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                                  on
                                    ? 'border-primary bg-primary text-white'
                                    : 'bg-background hover:bg-surface-2',
                                )}
                              >
                                {c.name}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </fieldset>
                  </li>
                )
              })}
            </ol>
          )}

          {error ? <Alert tone="error">{error}</Alert> : null}
          <LoadingButton
            type="button"
            state={state}
            successLabel={t('submitting')}
            disabled={!ready}
            onClick={() => void submit()}
          >
            <Send aria-hidden className="size-4" />
            {t('submit')}
          </LoadingButton>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
