'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Pencil } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input, Textarea } from '@/shared/ui/field'
import { FilterSelect } from '@/shared/ui/filter-select'
import { Segment } from '@/shared/ui/segment'
import { advisorKeys } from '../queries'
import { FollowupDialog } from './followup-dialog'
import { FOLLOWUP_MAX, type ItemStatus, needsContent, statusesOf } from './followup-ui'

type Item = Schemas['ProposalItemDto']

const NO_DOCUMENT = 'none'

/** 프로젝트 문서 목록(근거 문서 고르기). 054 문서 고르기와 같은 키 */
export function useProjectDocuments(projectId: string | null) {
  return useQuery({
    queryKey: ['project-documents', projectId],
    enabled: projectId !== null,
    queryFn: () =>
      unwrap(api.GET('/api/v1/projects/{id}/documents', { params: { path: { id: projectId ?? '' } } })),
  })
}

/** 055 가정·질문 상태 바꾸기. 저장만 하고 본문 반영은 따로 */
export function ItemDialog({
  requestId,
  projectId,
  item,
}: {
  requestId: string
  projectId: string | null
  item: Item
}) {
  const t = useTranslations('advisor.proposal.followup')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const documents = useProjectDocuments(projectId)
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<ItemStatus>(item.status)
  const [content, setContent] = useState(item.content ?? '')
  const [documentId, setDocumentId] = useState(item.documentId ?? NO_DOCUMENT)
  const [note, setNote] = useState(item.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const kind = item.kind === 'assumption' ? 'assumption' : 'question'

  function reset(next: boolean) {
    if (next) {
      setStatus(item.status)
      setContent(item.content ?? '')
      setDocumentId(item.documentId ?? NO_DOCUMENT)
      setNote(item.note ?? '')
      setError(null)
    }
    setOpen(next)
  }

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await unwrap(
        api.PUT('/api/v1/advisor/requests/{id}/proposal/items/{key}', {
          params: { path: { id: requestId, key: item.key } },
          body: {
            status,
            content: needsContent(status) ? content.trim() : null,
            documentId: documentId === NO_DOCUMENT ? null : documentId,
            note: note.trim() || null,
          },
        }),
      )
      await client.invalidateQueries({ queryKey: advisorKeys.proposal(requestId) })
      setOpen(false)
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }

  const docOptions = [
    { value: NO_DOCUMENT, label: t('item.noDocument') },
    ...(documents.data?.series ?? []).map((s) => ({
      value: s.latest.id,
      label: `${s.title} (${t('revision', { n: s.latest.revision })})`,
    })),
  ]
  const contentLabel =
    status === 'changed'
      ? t('item.content.changed')
      : status === 'rejected'
        ? t('item.content.rejected')
        : t('item.content.answered')
  return (
    <FollowupDialog
      open={open}
      onOpenChange={reset}
      title={t('item.title', { key: item.key })}
      description={item.text}
      trigger={
        <Button type="button" variant="ghost" size="sm" className="rounded-full">
          <Pencil aria-hidden className="size-3.5" />
          {t('item.open')}
        </Button>
      }
    >
      <Segment
        label={t('item.status')}
        options={statusesOf(kind)}
        value={status}
        onChange={setStatus}
        text={(v) => t(`status.${v}`)}
      />
      {needsContent(status) ? (
        <Field label={contentLabel}>
          {(field) => (
            <Textarea
              {...field}
              rows={4}
              maxLength={FOLLOWUP_MAX[kind]}
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          )}
        </Field>
      ) : null}
      <FilterSelect
        label={t('item.document')}
        value={documentId}
        options={docOptions}
        onChange={setDocumentId}
      />
      <Field label={t('item.note')}>
        {(field) => (
          <Input
            {...field}
            maxLength={FOLLOWUP_MAX.note}
            value={note}
            placeholder={t('item.notePlaceholder')}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
      {item.sections.length > 0 ? (
        <p className="text-xs text-muted">{t('item.pendingHint', { n: item.sections.length })}</p>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
          {t('close')}
        </Button>
        <Button
          type="button"
          disabled={busy || (needsContent(status) && !content.trim())}
          onClick={() => void submit()}
        >
          {t('item.save')}
        </Button>
      </div>
    </FollowupDialog>
  )
}
