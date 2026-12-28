'use client'

import { useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, FileSearch } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { advisorKeys } from '../queries'
import { FollowupDialog, ItemStatusChip } from './followup-dialog'
import { FOLLOWUP_MAX } from './followup-ui'
import { type PickedDocument, ProjectDocumentPicker } from '@/shared/ui/project-document-picker'

type Result = Schemas['ProposalFollowupSuggestionsDto']
type Suggestion = Schemas['ProposalFollowupSuggestionDto']

/** 근거 메모: 쪽 + 원문 인용(메모 한도 안으로) */
const noteOf = (s: Suggestion, page: (n: number) => string) =>
  `${s.page ? `${page(s.page)} ` : ''}“${s.quote}”`.slice(0, FOLLOWUP_MAX.note)

/**
 * 056 회의록에서 찾기: 문서 하나를 AI가 읽고 미확인 가정·질문의 답 후보를 낸다.
 * 후보는 저장하지 않는다. 사람이 하나씩 받아들이면 그때 상태가 바뀐다(반영 대기)
 */
export function SuggestDialog({ requestId, projectId }: { requestId: string; projectId: string | null }) {
  const t = useTranslations('advisor.proposal.followup')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<PickedDocument[]>([])
  const [result, setResult] = useState<Result | null>(null)
  const [accepted, setAccepted] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const document = picked[0]

  function reset(next: boolean) {
    if (next) {
      setPicked([])
      setResult(null)
      setAccepted([])
      setError(null)
    }
    setOpen(next)
  }

  async function run() {
    if (!document) return
    setBusy(true)
    setError(null)
    try {
      setResult(
        await unwrap(
          api.POST('/api/v1/advisor/requests/{id}/proposal/suggest', {
            params: { path: { id: requestId } },
            body: { document },
          }),
        ),
      )
    } catch (e) {
      setError(problem(e))
    } finally {
      setBusy(false)
    }
  }

  async function accept(s: Suggestion) {
    setError(null)
    try {
      await unwrap(
        api.PUT('/api/v1/advisor/requests/{id}/proposal/items/{key}', {
          params: { path: { id: requestId, key: s.key } },
          body: {
            status: s.status as 'confirmed',
            content: s.content,
            documentId: result?.document.id ?? null,
            note: noteOf(s, (n) => t('suggest.page', { n })),
          },
        }),
      )
      setAccepted((a) => [...a, s.key])
      await client.invalidateQueries({ queryKey: advisorKeys.proposal(requestId) })
    } catch (e) {
      setError(problem(e))
    }
  }

  const blocked = !document || (document.sendMode === 'original' && !document.confirmedUnmasked)
  return (
    <FollowupDialog
      open={open}
      onOpenChange={reset}
      wide
      title={t('suggest.title')}
      description={t('suggest.description')}
      trigger={
        <Button type="button" variant="outline" size="sm" className="rounded-full">
          <FileSearch aria-hidden className="size-3.5" />
          {t('suggest.open')}
        </Button>
      }
    >
      {result ? (
        <section className="flex flex-col gap-3">
          <p className="text-xs text-muted">{t('suggest.from', { title: result.document.title })}</p>
          {result.suggestions.length === 0 ? (
            <p className="rounded-xl bg-surface-2 px-3 py-3 text-sm text-muted">{t('suggest.none')}</p>
          ) : null}
          <ul className="flex flex-col gap-2">
            {result.suggestions.map((s) => {
              const done = accepted.includes(s.key)
              return (
                <li key={s.key} className="flex flex-col gap-1.5 rounded-xl border bg-background p-3 text-sm">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-black text-muted">{s.key}</span>
                    <ItemStatusChip status={s.status} label={t(`status.${s.status as 'open'}`)} />
                    <span className="min-w-0 text-muted">{s.text}</span>
                  </p>
                  {s.content ? <p className="font-bold">→ {s.content}</p> : null}
                  <p className="border-l-2 pl-2 text-xs text-muted">
                    {s.page ? `${t('suggest.page', { n: s.page })} · ` : ''}“{s.quote}”
                  </p>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant={done ? 'ghost' : 'outline'}
                      className="rounded-full"
                      disabled={done}
                      onClick={() => void accept(s)}
                    >
                      {done ? <Check aria-hidden className="size-3.5" /> : null}
                      {done ? t('suggest.accepted') : t('suggest.accept')}
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
          {accepted.length > 0 ? <Alert>{t('suggest.acceptedHint')}</Alert> : null}
        </section>
      ) : (
        <>
          <ProjectDocumentPicker projectId={projectId} value={picked} onChange={setPicked} max={1} />
          <p className="text-xs text-muted">{t('suggest.cost')}</p>
        </>
      )}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
          {t('close')}
        </Button>
        {result ? null : (
          <Button type="button" disabled={busy || blocked} onClick={() => void run()}>
            <FileSearch aria-hidden className="size-4" />
            {busy ? t('suggest.running') : t('suggest.run')}
          </Button>
        )}
      </div>
    </FollowupDialog>
  )
}
