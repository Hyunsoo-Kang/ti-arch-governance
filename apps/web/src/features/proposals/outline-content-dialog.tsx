'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { OUTLINE_CONTENT_LIMITS, OUTLINE_LIMITS } from '@tig/rules'
import { Loader2, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Textarea } from '@/shared/ui/field'
import { outlineKey } from './queries'

/** 여러 항목의 캐치프레이즈와 장표를 AI로 한 번에 쓴다 */
export function OutlineContentDialog({
  projectId,
  emptyIds,
  allIds,
  flushOutline,
  onStarted,
  children,
}: {
  projectId: string
  /** 내용이 없는 끝 항목 */
  emptyIds: string[]
  /** 끝 항목 전체 */
  allIds: string[]
  flushOutline: () => Promise<boolean>
  onStarted: () => void
  children: ReactNode
}) {
  const t = useTranslations('proposals.contentAi')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [scope, setScope] = useState<'empty' | 'all'>('empty')
  const [instruction, setInstruction] = useState('')
  const chosen = emptyIds.length === 0 ? 'all' : scope
  const ids = (chosen === 'all' ? allIds : emptyIds).slice(0, OUTLINE_CONTENT_LIMITS.rowsPerRun)
  const start = useMutation({
    mutationFn: async () => {
      if (!(await flushOutline())) throw new Error('save-failed')
      return unwrap(
        api.POST('/api/v1/projects/{id}/outline/contents/draft', {
          params: { path: { id: projectId } },
          body: { rowIds: ids, ...(instruction.trim() ? { instruction: instruction.trim() } : {}) },
        }),
      )
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: outlineKey(projectId) })
      onStarted()
      setOpen(false)
    },
  })
  const options = [
    { value: 'empty', label: t('empty', { n: emptyIds.length }), disabled: emptyIds.length === 0 },
    { value: 'all', label: t('all', { n: allIds.length }), disabled: false },
  ] as const
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('title')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('lead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-bold">{t('scope')}</legend>
            {options.map((o) => (
              <label key={o.value} className="flex items-center gap-2.5 text-sm has-disabled:text-muted">
                <input
                  type="radio"
                  name="outline-content-scope"
                  checked={chosen === o.value}
                  disabled={o.disabled}
                  onChange={() => setScope(o.value)}
                  className="size-4 accent-[var(--color-action)]"
                />
                {o.label}
              </label>
            ))}
            {chosen === 'all' ? <p className="text-xs text-muted">{t('allHint')}</p> : null}
          </fieldset>
          <Field label={t('instruction')}>
            {(field) => (
              <Textarea
                {...field}
                rows={3}
                maxLength={OUTLINE_LIMITS.instruction}
                value={instruction}
                placeholder={t('instructionPlaceholder')}
                onChange={(e) => setInstruction(e.target.value)}
              />
            )}
          </Field>
          {start.isError ? <Alert tone="error">{problem(start.error)}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="outline">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <Button
              type="button"
              disabled={start.isPending || ids.length === 0}
              onClick={() => start.mutate()}
            >
              {start.isPending ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Sparkles aria-hidden className="size-4" />
              )}
              {t('start', { n: ids.length })}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
