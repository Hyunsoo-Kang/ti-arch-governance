'use client'

import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Textarea } from '@/shared/ui/field'
import { advisorKeys } from '../queries'

const INSTRUCTION_MAX = 500

/** 장 하나 다시 쓰기(054 명세 6): 고쳐 쓸 방향을 적으면 새 판을 만든다 */
export function RewriteDialog({
  requestId,
  sectionKey,
  sectionTitle,
  disabled,
}: {
  requestId: string
  sectionKey: string
  sectionTitle: string
  disabled: boolean
}) {
  const t = useTranslations('advisor.proposal.rewrite')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [instruction, setInstruction] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/advisor/requests/{id}/proposal/sections/{key}/rewrite', {
          params: { path: { id: requestId, key: sectionKey } },
          body: instruction.trim() ? { instruction: instruction.trim() } : {},
        }),
      )
      await client.invalidateQueries({ queryKey: advisorKeys.proposal(requestId) })
      setOpen(false)
      setInstruction('')
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={disabled}>
          <RefreshCw aria-hidden className="size-3.5" />
          {t('open')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-lg font-black text-brand">
              {t('title', { section: sectionTitle })}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{t('label')}</Dialog.Description>
          <Field label={t('label')}>
            {(field) => (
              <Textarea
                {...field}
                rows={5}
                maxLength={INSTRUCTION_MAX}
                value={instruction}
                placeholder={t('placeholder')}
                onChange={(e) => setInstruction(e.target.value)}
              />
            )}
          </Field>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="outline">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <Button type="button" disabled={busy} onClick={() => void submit()}>
              <RefreshCw aria-hidden className="size-4" />
              {t('submit')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
