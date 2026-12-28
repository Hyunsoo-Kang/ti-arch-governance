'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { OUTLINE_CONTENT_LIMITS as LIMITS, outlinePageMark } from '@tig/rules'
import { Loader2, Merge, Plus, Scissors, Sparkles, Trash2, Undo2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { SaveIndicator } from '@/shared/review/save-indicator'
import { useAutosave } from '@/shared/review/use-autosave'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input, Textarea } from '@/shared/ui/field'
import {
  isLong,
  joinPage,
  linesOf,
  newPage,
  type OutlineContent,
  type OutlinePage,
  type OutlineRow,
  splitPage,
} from './outline-model'
import { outlineKey } from './queries'

interface Props {
  projectId: string
  row: OutlineRow
  content: OutlineContent | undefined
  /** 목차를 먼저 저장한다(새 줄은 저장돼야 내용을 붙일 수 있다). 실패하면 false */
  flushOutline: () => Promise<boolean>
}

/** 항목 하나의 캐치프레이즈와 장표. AI가 쓰는 동안은 기다린다 */
export function OutlineContentEditor(props: Props) {
  const t = useTranslations('proposals.content')
  const [epoch, setEpoch] = useState(0)
  if (props.content?.status === 'running')
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/6 px-4 py-3 text-sm">
        <Loader2 aria-hidden className="size-4 animate-spin text-primary motion-reduce:animate-none" />
        {t('running')}
      </p>
    )
  return <ContentForm key={epoch} {...props} onReplaced={() => setEpoch((n) => n + 1)} />
}

function ContentForm({
  projectId,
  row,
  content,
  flushOutline,
  onReplaced,
}: Props & { onReplaced: () => void }) {
  const t = useTranslations('proposals.content')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [value, setValue] = useState({
    catchphrase: content?.catchphrase ?? '',
    pages: content?.pages ?? [],
  })
  const etag = useRef(content?.etag ?? '"0"')
  const { pages } = value
  const setPages = (next: OutlinePage[]) => setValue((v) => ({ ...v, pages: next }))
  const setPage = (i: number, patch: Partial<OutlinePage>) =>
    setPages(pages.map((p, n) => (n === i ? { ...p, ...patch } : p)))

  const keep = useCallback(
    async (next: OutlineContent) => {
      etag.current = next.etag
      await client.cancelQueries({ queryKey: outlineKey(projectId) })
      client.setQueryData<Schemas['ProjectOutlineDto']>(outlineKey(projectId), (old) =>
        old ? { ...old, contents: [...old.contents.filter((c) => c.rowId !== next.rowId), next] } : old,
      )
    },
    [client, projectId],
  )
  const save = useCallback(
    async (next: typeof value) => {
      if (!(await flushOutline())) throw new Error('save-failed')
      await keep(
        await unwrap(
          api.PUT('/api/v1/projects/{id}/outline/contents/{rowId}', {
            params: { path: { id: projectId, rowId: row.id }, header: { 'If-Match': etag.current } },
            body: next,
          }),
        ),
      )
    },
    [flushOutline, keep, projectId, row.id],
  )
  const beacon = useCallback(
    (next: typeof value) => {
      void fetch(`/api/v1/projects/${projectId}/outline/contents/${encodeURIComponent(row.id)}`, {
        method: 'PUT',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify(next),
      })
    },
    [projectId, row.id],
  )
  const { state, flush, markSaved } = useAutosave({ value, save, onBeforeUnload: beacon, enabled: true })
  // 다른 항목으로 옮기면 기다리지 않고 저장한다
  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  }, [flush])
  useEffect(() => () => void flushRef.current(), [])

  const write = useMutation({
    mutationFn: async () => {
      if (!(await flushOutline()) || !(await flush())) throw new Error('save-failed')
      return unwrap(
        api.POST('/api/v1/projects/{id}/outline/contents/draft', {
          params: { path: { id: projectId } },
          body: { rowIds: [row.id] },
        }),
      )
    },
    onSuccess: () => client.invalidateQueries({ queryKey: outlineKey(projectId) }),
  })
  const undo = useMutation({
    mutationFn: async () => {
      if (!(await flush())) throw new Error('save-failed')
      return unwrap(
        api.POST('/api/v1/projects/{id}/outline/contents/{rowId}/undo', {
          params: { path: { id: projectId, rowId: row.id } },
        }),
      )
    },
    onSuccess: async (next) => {
      const body = { catchphrase: next.catchphrase, pages: next.pages }
      markSaved(body)
      setValue(body)
      await keep(next)
      onReplaced()
    },
  })
  const busy = write.isPending || undo.isPending
  const error = write.error ?? undo.error
  const written = value.catchphrase !== '' || pages.length > 0

  return (
    <section aria-label={t('title')} className="flex flex-col gap-4 border-t pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-black text-brand">{t('title')}</h3>
        {written || state !== 'idle' ? <SaveIndicator area="proposals" state={state} /> : null}
        <div className="ml-auto flex flex-wrap gap-2">
          {content?.canUndo ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => undo.mutate()}>
              <Undo2 aria-hidden className="size-4" />
              {t('undo')}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || row.title.trim() === ''}
            onClick={() => write.mutate()}
          >
            {write.isPending ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              <Sparkles aria-hidden className="size-4" />
            )}
            {written ? t('rewrite') : t('write')}
          </Button>
        </div>
      </div>
      {error ? <Alert tone="error">{problem(error)}</Alert> : null}
      {state === 'conflict' ? <Alert tone="error">{t('conflict')}</Alert> : null}
      {content?.status === 'failed' && !write.isPending ? <Alert tone="error">{t('failed')}</Alert> : null}

      <Field label={t('catchphrase')}>
        {(field) => (
          <Input
            {...field}
            uiSize="sm"
            value={value.catchphrase}
            maxLength={LIMITS.catchphrase}
            placeholder={t('catchphrasePlaceholder')}
            onChange={(e) => setValue({ ...value, catchphrase: e.target.value })}
          />
        )}
      </Field>

      {pages.map((page, i) => {
        const name = `${row.title}${outlinePageMark(i, pages.length)}`
        const split = splitPage(pages, i)
        const joined = joinPage(pages, i)
        return (
          <fieldset key={i} className="flex min-w-0 flex-col gap-2.5 rounded-xl bg-background p-3.5">
            <legend className="sr-only">{t('page', { n: i + 1 })}</legend>
            <div className="flex flex-wrap items-center gap-1">
              <p className="min-w-0 flex-1 truncate text-[13px] font-bold tabular-nums">{name}</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={split === pages}
                onClick={() => setPages(split)}
              >
                <Scissors aria-hidden className="size-4" />
                {t('split')}
              </Button>
              {i > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={joined === pages}
                  onClick={() => setPages(joined)}
                >
                  <Merge aria-hidden className="size-4" />
                  {t('join')}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('removePage', { n: i + 1 })}
                title={t('removePage', { n: i + 1 })}
                onClick={() => setPages(pages.filter((_, n) => n !== i))}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </div>
            <Field label={t('topic')}>
              {(field) => (
                <Input
                  {...field}
                  uiSize="sm"
                  value={page.topic}
                  maxLength={LIMITS.topic}
                  onChange={(e) => setPage(i, { topic: e.target.value })}
                />
              )}
            </Field>
            <Field label={t('lines')}>
              {(field) => (
                <Textarea
                  {...field}
                  uiSize="sm"
                  rows={Math.max(4, page.lines.length + 1)}
                  value={page.lines.join('\n')}
                  placeholder={t('linesPlaceholder')}
                  onChange={(e) => setPage(i, { lines: linesOf(e.target.value) })}
                />
              )}
            </Field>
            {isLong(page) ? (
              <p className="text-xs font-bold text-st-needs">{t('long', { n: LIMITS.pageLines })}</p>
            ) : null}
          </fieldset>
        )
      })}
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pages.length >= LIMITS.pages}
          onClick={() => setPages([...pages, newPage()])}
        >
          <Plus aria-hidden className="size-4" />
          {t('addPage')}
        </Button>
      </div>
    </section>
  )
}
