'use client'

import { useQuery } from '@tanstack/react-query'
import { Check, ClipboardPlus, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type SyntheticEvent, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SkeletonList } from '@/shared/ui/skeleton'
import { templateOptionsOf } from './campaigns/template-options'

/**
 * 시스템 화면의 "수시 평가" 버튼(T029, FR-008). 시스템 부문 아키텍트에게만 보인다.
 * 인터페이스 고정(다른 화면이 import): props를 바꾸지 않는다.
 */
export function AdhocAssessmentButton({ systemId, canCreate }: { systemId: string; canCreate: boolean }) {
  const t = useTranslations('compliance.campaigns.adhoc')
  const problem = useProblemMessage()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [templateId, setTemplateId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const templates = useQuery({
    queryKey: ['cmp-templates'],
    enabled: open,
    queryFn: () => unwrap(api.GET('/api/v1/compliance/templates')),
  })
  const options = templateOptionsOf(templates.data ?? [])
  const chosen = templateId ?? (options.length === 1 ? (options[0]?.id ?? null) : null)
  if (!canCreate) return null

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    if (!chosen) return
    setState('loading')
    setError(null)
    try {
      const created = await unwrap(
        api.POST('/api/v1/compliance/assessments', {
          body: { systemId, templateId: chosen, ...(title.trim() ? { title: title.trim() } : {}) },
        }),
      )
      setState('success')
      window.setTimeout(() => router.push(`/compliance/${created.code}`), 500)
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
        if (!next) {
          setError(null)
          setState('idle')
        }
      }}
    >
      <Dialog.Trigger asChild>
        {/* 이미지 머리 위에 놓이므로 다른 머리 동작과 같은 유리 단추로 그린다 */}
        <Button
          variant="outline"
          size="toolbar"
          className="rounded-full border-white/30 bg-white/10 whitespace-nowrap text-white backdrop-blur hover:bg-white/20"
        >
          <ClipboardPlus aria-hidden className="size-4" />
          {t('button')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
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
          <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-bold text-foreground">{t('template')}</legend>
              {templates.isPending ? (
                <SkeletonList rows={2} itemClassName="h-16 p-3" />
              ) : options.length === 0 ? (
                <Alert tone="error">{t('templateNone')}</Alert>
              ) : (
                <div role="radiogroup" aria-label={t('template')} className="flex flex-col gap-2">
                  {options.map((tpl) => {
                    const on = chosen === tpl.id
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setTemplateId(tpl.id)}
                        className={cn(
                          'flex items-center gap-3 rounded-xl border bg-background p-3 text-left transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                          on ? 'border-primary shadow-card' : 'hover:border-muted',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors duration-200',
                            on ? 'border-primary bg-primary text-white' : 'border-surface-2',
                          )}
                        >
                          {on ? <Check className="size-3.5 m-check-pop" strokeWidth={3} /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-black text-foreground">
                            {tpl.name}
                          </span>
                          <span className="text-xs text-muted">
                            {t('templateMeta', { n: tpl.versionNo, items: tpl.items, stages: tpl.stages })}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </fieldset>
            <Field label={t('titleField')}>
              {(props) => (
                <Input
                  {...props}
                  maxLength={120}
                  placeholder={t('titlePlaceholder')}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              )}
            </Field>
            {error ? <Alert tone="error">{error}</Alert> : null}
            <div className="flex justify-end">
              <div className="w-36">
                <LoadingButton
                  type="submit"
                  state={state}
                  successLabel={t('created')}
                  disabled={!chosen || state !== 'idle'}
                >
                  {t('create')}
                </LoadingButton>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
