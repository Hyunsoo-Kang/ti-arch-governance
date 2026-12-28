'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { OUTLINE_LIMITS } from '@tig/rules'
import { Loader2, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useState } from 'react'
import { type PickedDocument, ProjectDocumentPicker } from '@/shared/ui/project-document-picker'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Textarea } from '@/shared/ui/field'
import { outlineKey } from './queries'

/** AI 목차 초안 시작: 읽을 RFP 하나와 지시. 저장된 목차는 바뀌지 않는다 */
export function OutlineDraftDialog({ projectId, children }: { projectId: string; children: ReactNode }) {
  const t = useTranslations('proposals.ai')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [documents, setDocuments] = useState<PickedDocument[]>([])
  const [instruction, setInstruction] = useState('')
  const document = documents[0]
  const start = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/projects/{id}/outline/draft', {
          params: { path: { id: projectId } },
          body: {
            ...(document ? { document } : {}),
            ...(instruction.trim() ? { instruction: instruction.trim() } : {}),
          },
        }),
      ),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: outlineKey(projectId) })
      setOpen(false)
    },
  })
  const needsConsent = document?.sendMode === 'original' && !document.confirmedUnmasked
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
          <div role="group" aria-label={t('document')} className="flex flex-col gap-2">
            <p className="text-sm font-bold">{t('document')}</p>
            <ProjectDocumentPicker projectId={projectId} value={documents} onChange={setDocuments} max={1} />
            {document ? null : <p className="text-xs text-muted">{t('noDocument')}</p>}
          </div>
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
            <Button type="button" disabled={start.isPending || needsConsent} onClick={() => start.mutate()}>
              {start.isPending ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Sparkles aria-hidden className="size-4" />
              )}
              {t('start')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
