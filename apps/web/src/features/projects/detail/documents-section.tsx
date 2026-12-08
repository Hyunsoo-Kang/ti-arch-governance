'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ATTACHMENT_MAX_BYTES as MAX_BYTES } from '@tig/rules'
import {
  ChevronDown,
  Download,
  FileArchive,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Lock,
  Presentation,
} from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'
import { Alert, Field, Input } from '@/shared/ui/field'
import { FileDrop } from '@/shared/ui/motion/file-drop'
import { HoldIconButton } from '@/shared/ui/motion/hold-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SectionHead, stagger } from '@/shared/ui/record'
import { EMPTY_BOX } from './detail-styles'

type Kind = Schemas['ProjectDocumentKind']
type Media = Schemas['ProjectDocumentMediaType']
type Series = Schemas['ProjectDocumentSeriesDto']
type Revision = Schemas['ProjectDocumentRevisionDto']

const KINDS: readonly Kind[] = ['rfp', 'proposal', 'contract', 'minutes', 'deliverable', 'other']
const MEDIA: readonly Media[] = ['pdf', 'docx', 'pptx', 'xlsx', 'hwp', 'hwpx']
const ACCEPT = MEDIA.map((m) => `.${m}`).join(',')

/** 종류는 색 면으로 구분한다(줄무늬·테두리 강조 없이) */
const KIND_TONE: Record<Kind, string> = {
  rfp: 'bg-primary/10 text-primary',
  proposal: 'bg-sky/15 text-link',
  contract: 'bg-st-accepted/15 text-st-accepted',
  minutes: 'bg-st-review/15 text-st-review',
  deliverable: 'bg-area-da/15 text-area-da',
  other: 'bg-surface-2 text-muted',
}

const mediaOf = (name: string): Media | null => {
  const ext = name.toLowerCase().split('.').pop() ?? ''
  return MEDIA.find((m) => m === ext) ?? null
}

const iconOf = (media: Media) =>
  media === 'pptx'
    ? Presentation
    : media === 'xlsx'
      ? FileSpreadsheet
      : media === 'hwp' || media === 'hwpx'
        ? FileArchive
        : FileText

const titleOf = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_]+/g, ' ')
    .trim()
    .slice(0, 120)

const keyOf = (projectId: string) => ['project-documents', projectId] as const

const downloadHref = (projectId: string, id: string) =>
  `/api/v1/projects/${projectId}/documents/${id}/download`

/** 서명 URL로 저장소에 직접 올리고 서버가 형식을 확인한다(AI 첨부와 같은 흐름) */
async function uploadDocument(
  projectId: string,
  file: File,
  meta: { kind: Kind; title: string; note: string | null; seriesId?: string },
  uploadFailed: string,
) {
  const media = mediaOf(file.name)
  if (!media) throw new Error('type')
  const issued = await unwrap(
    api.POST('/api/v1/projects/{id}/documents', {
      params: { path: { id: projectId } },
      body: {
        kind: meta.kind,
        title: meta.title,
        note: meta.note,
        fileName: file.name,
        mediaType: media,
        sizeBytes: file.size,
        ...(meta.seriesId ? { seriesId: meta.seriesId } : {}),
      },
    }),
  )
  const put = await fetch(issued.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
  })
  if (!put.ok) throw new Error(uploadFailed)
  return unwrap(
    api.POST('/api/v1/projects/{id}/documents/{documentId}/confirm', {
      params: { path: { id: projectId, documentId: issued.id } },
    }),
  )
}

/** 052 프로젝트 문서: RFP·제안서·회의록 원문. 내려받기는 감사에 남는다 */
export function DocumentsSection({ projectId }: { projectId: string }) {
  const t = useTranslations('projects.detail.documents')
  const docs = useQuery({
    queryKey: keyOf(projectId),
    queryFn: () =>
      unwrap(api.GET('/api/v1/projects/{id}/documents', { params: { path: { id: projectId } } })),
  })
  const series = docs.data?.series ?? []
  const canManage = docs.data?.canManage ?? false

  return (
    <section aria-labelledby="documents-title" className="m-fade-up flex flex-col gap-3" style={stagger(5)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionHead
          id="documents-title"
          icon={FileText}
          title={t('title')}
          meta={series.length > 0 ? t('meta', { n: series.length }) : undefined}
        />
        {series.length > 0 ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
            <Lock aria-hidden className="size-3" />
            {t('confidential')}
          </span>
        ) : null}
      </div>
      {docs.isPending ? null : series.length === 0 ? (
        canManage ? null : (
          <EmptyState compact className={EMPTY_BOX} title={t('empty')} />
        )
      ) : (
        <ol className="divide-y rounded-xl bg-background">
          {series.map((s, i) => (
            <SeriesRow key={s.seriesId} projectId={projectId} series={s} canManage={canManage} index={i} />
          ))}
        </ol>
      )}
      {canManage ? <UploadBox projectId={projectId} /> : null}
    </section>
  )
}

function UploadBox({ projectId }: { projectId: string }) {
  const t = useTranslations('projects.detail.documents')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [kind, setKind] = useState<Kind>('rfp')
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const upload = useMutation({
    mutationFn: (f: File) =>
      uploadDocument(
        projectId,
        f,
        { kind, title: title.trim(), note: note.trim() || null },
        t('uploadFailed'),
      ),
    onSuccess: async () => {
      setFile(null)
      setTitle('')
      setNote('')
      await client.invalidateQueries({ queryKey: keyOf(projectId) })
    },
    onError: (cause) => setError(problem(cause)),
  })

  function pick(files: File[]) {
    const next = files[0]
    if (!next) return
    setError(null)
    if (!mediaOf(next.name)) {
      setError(t('badType'))
      return
    }
    if (next.size > MAX_BYTES) {
      setError(t('tooBig'))
      return
    }
    setFile(next)
    setTitle(titleOf(next.name))
    if (/rfp|제안요청/i.test(next.name)) setKind('rfp')
    else if (/제안서|proposal/i.test(next.name)) setKind('proposal')
    else if (/회의록|minutes/i.test(next.name)) setKind('minutes')
  }

  if (!file)
    return (
      <div className="flex flex-col gap-2">
        <FileDrop title={t('drop')} accept={ACCEPT} onFiles={pick}>
          <span>{t('limits')}</span>
        </FileDrop>
        {error ? <Alert tone="error">{error}</Alert> : null}
      </div>
    )

  const Icon = iconOf(mediaOf(file.name) ?? 'pdf')
  return (
    <form
      className="m-rise flex flex-col gap-4 rounded-xl bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (title.trim().length === 0 || upload.isPending) return
        setError(null)
        upload.mutate(file)
      }}
    >
      <div className="flex items-center gap-3">
        <Icon aria-hidden className="size-5 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">{file.name}</span>
        <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{sizeLabel(file.size)}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <SpringDropdown
          label={t('kind')}
          options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
          value={kind}
          placeholder={t('kind')}
          onChange={setKind}
        />
        <Field label={t('docTitle')}>
          {(props) => (
            <Input
              {...props}
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          )}
        </Field>
      </div>
      <Field label={t('note')}>
        {(props) => (
          <Input
            {...props}
            value={note}
            maxLength={500}
            placeholder={t('notePlaceholder')}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={upload.isPending}
          onClick={() => {
            setFile(null)
            setError(null)
          }}
        >
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={upload.isPending || title.trim().length === 0}>
          {upload.isPending ? t('uploading') : t('upload')}
        </Button>
      </div>
    </form>
  )
}

function SeriesRow({
  projectId,
  series: s,
  canManage,
  index,
}: {
  projectId: string
  series: Series
  canManage: boolean
  index: number
}) {
  const t = useTranslations('projects.detail.documents')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: keyOf(projectId) })

  const revise = useMutation({
    mutationFn: (file: File) =>
      uploadDocument(
        projectId,
        file,
        { kind: s.kind, title: s.title, note: null, seriesId: s.seriesId },
        t('uploadFailed'),
      ),
    onSuccess: refresh,
    onError: (cause) => setError(problem(cause)),
  })

  const archive = async (id: string) => {
    setError(null)
    try {
      await unwrap(
        api.DELETE('/api/v1/projects/{id}/documents/{documentId}', {
          params: { path: { id: projectId, documentId: id } },
        }),
      )
      await refresh()
    } catch (cause) {
      setError(problem(cause))
    }
  }

  return (
    <li className="m-rise flex flex-col gap-2 px-3 py-3" style={stagger(index)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-nowrap">
        <span
          className={cn(
            'inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-[11px] font-bold',
            KIND_TONE[s.kind],
          )}
        >
          {t(`kinds.${s.kind}`)}
        </span>
        <span className="min-w-0 flex-1 basis-40 truncate text-sm font-bold text-foreground" title={s.title}>
          {s.title}
        </span>
        <span className="shrink-0 rounded-md bg-surface-2 px-1.5 font-mono text-[11px] text-muted">
          {t('revision', { n: s.latest.revision })}
        </span>
        <span className="flex shrink-0 items-center gap-0.5">
          <DownloadLink projectId={projectId} revision={s.latest} />
          {canManage ? (
            <>
              <button
                type="button"
                aria-label={t('newRevision')}
                title={t('newRevision')}
                disabled={revise.isPending}
                onClick={() => input.current?.click()}
                className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-50"
              >
                <FilePlus2 aria-hidden className={cn('size-4', revise.isPending && 'animate-pulse')} />
              </button>
              <input
                ref={input}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setError(null)
                  if (!mediaOf(file.name)) {
                    setError(t('badType'))
                    return
                  }
                  if (file.size > MAX_BYTES) {
                    setError(t('tooBig'))
                    return
                  }
                  revise.mutate(file)
                }}
              />
              <HoldIconButton
                label={t('archive')}
                hint={t('archiveHint')}
                onConfirm={() => archive(s.latest.id)}
              >
                <FileArchive aria-hidden className="size-4" />
              </HoldIconButton>
            </>
          ) : null}
        </span>
      </div>
      <RevisionMeta revision={s.latest} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      {s.previous.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex w-fit items-center gap-1 text-xs font-bold text-link hover:underline"
          >
            <ChevronDown aria-hidden className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
            {open ? t('hidePrevious') : t('previous', { n: s.previous.length })}
          </button>
          {open ? (
            <ol className="m-rise flex flex-col gap-1 rounded-lg bg-surface px-3 py-2">
              {s.previous.map((r) => (
                <li key={r.id} className="flex items-center gap-3">
                  <span className="w-10 shrink-0 font-mono text-[11px] text-muted">
                    {t('revision', { n: r.revision })}
                  </span>
                  <div className="min-w-0 flex-1">
                    <RevisionMeta revision={r} />
                  </div>
                  <DownloadLink projectId={projectId} revision={r} />
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

function RevisionMeta({ revision: r }: { revision: Revision }) {
  const t = useTranslations('projects.detail.documents')
  const format = useFormatter()
  const Icon = iconOf(r.mediaType)
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
      <span className="inline-flex min-w-0 items-center gap-1">
        <Icon aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate">{r.fileName}</span>
      </span>
      <span className="font-mono tabular-nums">{sizeLabel(r.sizeBytes)}</span>
      <span>
        {t('by', {
          name: r.uploadedBy?.name ?? t('unknownUser'),
          date: format.dateTime(new Date(r.uploadedAt), { dateStyle: 'medium' }),
        })}
      </span>
      {r.note ? <span className="basis-full text-foreground/80">{r.note}</span> : null}
    </p>
  )
}

function DownloadLink({ projectId, revision }: { projectId: string; revision: Revision }) {
  const t = useTranslations('projects.detail.documents')
  return (
    <a
      href={downloadHref(projectId, revision.id)}
      aria-label={t('download', { name: revision.fileName })}
      title={t('download', { name: revision.fileName })}
      className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      <Download aria-hidden className="size-4" />
    </a>
  )
}

function sizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
