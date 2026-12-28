'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { outlineChapters, outlineLeaves } from '@tig/rules'
import { Check, ListPlus, Loader2, Presentation, Sparkles, Trash2 } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { SaveIndicator } from '@/shared/review/save-indicator'
import { useAutosave } from '@/shared/review/use-autosave'
import { Button } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'
import { Alert } from '@/shared/ui/field'
import { ChapterMap } from './chapter-map'
import { ExportMenu } from './export-menu'
import { OutlineDeck } from './outline-deck'
import { OutlineCoverage } from './outline-coverage'
import { OutlineDraftDialog } from './outline-draft-dialog'
import { OutlineContentDialog } from './outline-content-dialog'
import { OutlineContentEditor } from './outline-content-editor'
import {
  contentText,
  defaultRows,
  emptyLeaves,
  hasContent,
  newRow,
  type OutlineRow,
  outlineText,
  slidesOf,
  togglePrinciple,
} from './outline-model'
import { OutlineStart } from './outline-start'
import { OutlineRowEditor } from './outline-row-editor'
import { OutlineTree } from './outline-tree'
import { outlineKey, useOutline } from './queries'

type Draft = NonNullable<Schemas['ProjectOutlineDto']['draft']>

/** 072 제안서 목차: 원칙을 장·절에 배치한다. 고친 것은 자동 저장, AI 초안은 적용해야 바뀐다 */
export function OutlineBoard({
  projectId,
  initial,
}: {
  projectId: string
  initial: Schemas['ProjectOutlineDto']
}) {
  const t = useTranslations('proposals')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const { data } = useOutline(projectId, initial)
  const { canEdit, principles, draft } = data
  const [rows, setRows] = useState<OutlineRow[]>(initial.rows)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showPages, setShowPages] = useState(false)
  const contents = useMemo(() => new Map(data.contents.map((c) => [c.rowId, c])), [data.contents])
  const contentIds = useMemo(
    () => new Set(data.contents.filter((c) => c.status === 'running' || hasContent(c)).map((c) => c.rowId)),
    [data.contents],
  )
  const leaves = useMemo(() => outlineLeaves(rows), [rows])
  const slides = useMemo(() => slidesOf(rows, contents), [rows, contents])
  const chapters = useMemo(
    () =>
      outlineChapters(rows, (r) => {
        const c = contents.get(r.id)
        return hasContent(c) ? Math.max(1, c.pages.length) : 0
      }),
    [rows, contents],
  )
  const leafIds = useMemo(() => new Set(leaves.map((r) => r.id)), [leaves])
  const emptyIds = useMemo(() => emptyLeaves(rows, contents).map((r) => r.id), [rows, contents])
  const etag = useRef(initial.etag)
  const byCode = useMemo(() => new Map(principles.map((p) => [p.code, p])), [principles])
  const placedCodes = useMemo(() => new Set(rows.flatMap((r) => r.principles)), [rows])

  const put = useCallback(
    async (next: OutlineRow[], draftId?: string) => {
      const saved = await unwrap(
        api.PUT('/api/v1/projects/{id}/outline', {
          params: { path: { id: projectId }, header: { 'If-Match': etag.current } },
          body: { rows: next, ...(draftId ? { draftId } : {}) },
        }),
      )
      etag.current = saved.etag
    },
    [projectId],
  )
  const save = useCallback((next: OutlineRow[]) => put(next), [put])
  const beacon = useCallback(
    (next: OutlineRow[]) => {
      void fetch(`/api/v1/projects/${projectId}/outline`, {
        method: 'PUT',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify({ rows: next }),
      })
    },
    [projectId],
  )
  const { state, flush, markSaved } = useAutosave({
    value: rows,
    save,
    onBeforeUnload: beacon,
    enabled: canEdit,
  })

  const apply = useMutation({
    mutationFn: async (ready: Draft) => {
      if (!(await flush())) throw new Error('save-failed')
      await put(ready.rows, ready.id)
      return ready.rows
    },
    onSuccess: async (next) => {
      markSaved(next)
      setRows(next)
      setSelectedId(null)
      await client.invalidateQueries({ queryKey: outlineKey(projectId) })
    },
  })
  const discard = useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.DELETE('/api/v1/projects/{id}/outline/draft/{draftId}', {
          params: { path: { id: projectId, draftId: id } },
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: outlineKey(projectId) }),
  })
  /** 조견표는 저장된 목차로 만든다 — 먼저 저장한다 */
  const download = useMutation({
    mutationFn: async () => {
      if (!(await flush())) throw new Error('save-failed')
      window.location.assign(`/api/v1/projects/${projectId}/outline/export`)
    },
  })

  const writing = data.contents.filter((c) => c.status === 'running').length
  const failed = data.contents.filter((c) => c.status === 'failed').length
  const ready = draft?.status === 'ready' ? draft : null
  const shownRows = ready ? ready.rows : rows
  const running = draft?.status === 'running'
  const start = (next: OutlineRow[]) => {
    setRows(next)
    setSelectedId(next[0]?.id ?? null)
  }
  const aiButton = (
    <OutlineDraftDialog projectId={projectId}>
      <Button
        type="button"
        variant={rows.length > 0 ? 'outline' : 'primary'}
        size="toolbar"
        disabled={running || writing > 0}
      >
        <Sparkles aria-hidden className="size-4" />
        {rows.length > 0 ? t('aiAgain') : t('aiMake')}
      </Button>
    </OutlineDraftDialog>
  )

  // 저장 오류·충돌이나 실패한 초안이 있으면 그것을 알리는 아래 화면을 쓴다
  if (canEdit && rows.length === 0 && (!draft || running) && state === 'idle')
    return (
      <OutlineStart
        principles={principles.length}
        running={running}
        aiButton={aiButton}
        onDefault={() => start(defaultRows())}
      />
    )

  return (
    <div className="grid gap-8 px-4 pt-3 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8">
      {rows.length > 0 && !ready ? (
        <div className="min-w-0 pt-2 lg:col-span-2">
          <ChapterMap chapters={chapters} />
        </div>
      ) : null}
      <div className="flex min-w-0 flex-col gap-5">
        {ready ? null : (
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && rows.length > 0 ? (
              <>
                <OutlineContentDialog
                  projectId={projectId}
                  emptyIds={emptyIds}
                  allIds={leaves.filter((r) => r.title.trim() !== '').map((r) => r.id)}
                  flushOutline={flush}
                  onStarted={() => setSelectedId(null)}
                >
                  <Button type="button" size="toolbar" disabled={running || writing > 0}>
                    <Sparkles aria-hidden className="size-4" />
                    {t('contentAi.open')}
                  </Button>
                </OutlineContentDialog>
                {aiButton}
              </>
            ) : null}
            {slides.length > 0 ? (
              <OutlineDeck slides={slides}>
                <Button type="button" variant="outline" size="toolbar">
                  <Presentation aria-hidden className="size-4" />
                  {t('deck.open')}
                </Button>
              </OutlineDeck>
            ) : null}
            {rows.length > 0 ? (
              <ExportMenu
                outlineText={() => outlineText(rows)}
                contentText={contentIds.size > 0 ? () => contentText(rows, contents) : null}
                busy={download.isPending}
                onDownload={() => download.mutate()}
              />
            ) : null}
          </div>
        )}

        {!ready && (contentIds.size > 0 || (canEdit && (rows.length > 0 || state !== 'idle'))) ? (
          <div className="flex min-h-6 flex-wrap items-center justify-between gap-3">
            {contentIds.size > 0 ? (
              <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px] font-bold">
                <input
                  type="checkbox"
                  checked={showPages}
                  onChange={(e) => setShowPages(e.target.checked)}
                  className="size-4 accent-[var(--color-action)]"
                />
                {t('showPages')}
                <span className="font-normal text-muted tabular-nums">
                  {t('contentProgress', {
                    done: leaves.filter((r) => hasContent(contents.get(r.id))).length,
                    n: leaves.length,
                  })}
                </span>
              </label>
            ) : null}
            {canEdit ? (
              <span className="ml-auto">
                <SaveIndicator area="proposals" state={state} />
              </span>
            ) : null}
          </div>
        ) : null}
        {state === 'conflict' ? (
          <Alert tone="error">
            <span className="flex flex-wrap items-center justify-between gap-2">
              {t('conflict')}
              <Button type="button" variant="outline" size="sm" onClick={() => window.location.reload()}>
                {t('reload')}
              </Button>
            </span>
          </Alert>
        ) : null}
        {writing > 0 && !ready ? (
          <div role="status" className="flex flex-col gap-2 rounded-2xl bg-primary/6 px-5 py-4 text-sm">
            <p className="flex items-center gap-2 font-black text-brand">
              <Loader2 aria-hidden className="size-4 animate-spin text-primary motion-reduce:animate-none" />
              {t('contentAi.running', { n: writing })}
            </p>
            <p className="text-muted">{t('contentAi.runningHint')}</p>
          </div>
        ) : null}
        {failed > 0 && writing === 0 && canEdit && !ready ? (
          <Alert tone="error">{t('contentAi.failed', { n: failed })}</Alert>
        ) : null}
        {running ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl bg-primary/6 px-5 py-4 text-sm leading-relaxed"
          >
            <Loader2
              aria-hidden
              className="mt-0.5 size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
            />
            <div>
              <p className="font-black text-brand">{t('ai.running')}</p>
              <p className="text-muted">{t('ai.runningHint')}</p>
            </div>
          </div>
        ) : null}
        {draft?.status === 'failed' ? (
          <Alert tone="error">
            <span className="flex flex-wrap items-center justify-between gap-2">
              {t('ai.failed')}
              <Button type="button" variant="outline" size="sm" onClick={() => discard.mutate(draft.id)}>
                {t('ai.dismiss')}
              </Button>
            </span>
          </Alert>
        ) : null}
        {ready ? (
          <DraftBar
            draft={ready}
            replaces={rows.length > 0}
            losesContent={contentIds.size > 0}
            busy={apply.isPending || discard.isPending}
            error={apply.isError ? problem(apply.error) : discard.isError ? problem(discard.error) : null}
            onApply={() => apply.mutate(ready)}
            onDiscard={() => discard.mutate(ready.id)}
          />
        ) : null}

        {shownRows.length === 0 ? (
          running ? null : (
            <EmptyState
              className="rounded-2xl border border-dashed"
              title={t('empty')}
              hint={canEdit ? t('emptyHint') : t('emptyReadOnly')}
              action={
                canEdit ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {aiButton}
                    <Button
                      type="button"
                      variant="outline"
                      size="toolbar"
                      onClick={() => start(defaultRows())}
                    >
                      <ListPlus aria-hidden className="size-4" />
                      {t('startDefault')}
                    </Button>
                  </div>
                ) : undefined
              }
            />
          )
        ) : (
          <OutlineTree
            rows={shownRows}
            byCode={byCode}
            {...(ready ? {} : { contents, showPages })}
            {...(canEdit && !ready
              ? {
                  selectedId,
                  onSelect: setSelectedId,
                  renderEditor: (row: OutlineRow, index: number, number: string) => (
                    <OutlineRowEditor
                      key={row.id}
                      rows={rows}
                      index={index}
                      number={number}
                      principles={principles}
                      placedCodes={placedCodes}
                      contentIds={contentIds}
                      contentEditor={
                        leafIds.has(row.id) || contentIds.has(row.id) ? (
                          <OutlineContentEditor
                            projectId={projectId}
                            row={row}
                            content={contents.get(row.id)}
                            flushOutline={flush}
                          />
                        ) : null
                      }
                      onChange={setRows}
                      onSelect={setSelectedId}
                    />
                  ),
                }
              : {})}
          />
        )}
        {canEdit && !ready && rows.length > 0 ? (
          <div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const row = newRow(1)
                setRows([...rows, row])
                setSelectedId(row.id)
              }}
            >
              <ListPlus aria-hidden className="size-4" />
              {t('addChapter')}
            </Button>
          </div>
        ) : null}
      </div>

      <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto">
        <OutlineCoverage
          rows={shownRows}
          principles={principles}
          onPlace={
            canEdit && !ready && selectedId
              ? (code) =>
                  setRows((all) => all.map((r) => (r.id === selectedId ? togglePrinciple(r, code) : r)))
              : null
          }
        />
      </aside>
    </div>
  )
}

function DraftBar({
  draft,
  replaces,
  losesContent,
  busy,
  error,
  onApply,
  onDiscard,
}: {
  draft: Draft
  replaces: boolean
  losesContent: boolean
  busy: boolean
  error: string | null
  onApply: () => void
  onDiscard: () => void
}) {
  const t = useTranslations('proposals.ai')
  const format = useFormatter()
  return (
    <section
      aria-labelledby="outline-draft-title"
      className="flex flex-col gap-3 rounded-2xl bg-primary/6 px-5 py-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="outline-draft-title" className="flex items-center gap-1.5 text-sm font-black text-brand">
            <Sparkles aria-hidden className="size-4" />
            {t('ready')}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {draft.tocFound
              ? t('tocFound', { title: draft.documentTitle ?? '' })
              : draft.documentTitle
                ? t('tocMissing', { title: draft.documentTitle })
                : t('noRfp')}{' '}
            {replaces ? t('replaces') : t('notSaved')}
            {losesContent ? <strong className="text-foreground"> {t('losesContent')}</strong> : null}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {format.dateTime(new Date(draft.startedAt), { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onDiscard}>
            <Trash2 aria-hidden className="size-4" />
            {t('discard')}
          </Button>
          <Button type="button" size="sm" disabled={busy} onClick={onApply}>
            <Check aria-hidden className="size-4" />
            {t('apply')}
          </Button>
        </div>
      </div>
      {draft.notes.length > 0 ? (
        <div className="text-xs leading-relaxed">
          <p className="font-bold">{t('notes')}</p>
          <ul className="mt-1 list-disc pl-4 text-muted">
            {draft.notes.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
    </section>
  )
}
