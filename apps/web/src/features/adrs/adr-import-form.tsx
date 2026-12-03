'use client'

import { useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Download, FileSpreadsheet } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type ReactNode, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import { AdrStatusBadge } from './adr-status-badge'

type Preview = Schemas['ImportPreviewDto']
type PreviewRow = Schemas['ImportPreviewRowDto']
type Result = Schemas['ImportCommitRowDto'][]
const FILE_LIMIT = 2 * 1024 * 1024
const XLSX_MEDIA_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function AdrImportForm() {
  const t = useTranslations('adrs.import')
  const problemMessage = useProblemMessage()
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<'preview' | 'commit' | null>(null)
  const inFlight = useRef(false)
  const stage = result ? 2 : preview ? 1 : 0
  const steps = [t('stepFile'), t('stepPreview'), t('stepResult')]

  async function validateFile() {
    if (!file || inFlight.current) return
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size === 0 || file.size > FILE_LIMIT) {
      setError(t('invalidFile'))
      return
    }
    inFlight.current = true
    setError(null)
    setPreview(null)
    setPending('preview')
    let uploading = false
    try {
      const issued = await unwrap(
        api.POST('/api/v1/adrs/bulk-imports/uploads', {
          body: { fileName: file.name, sizeBytes: file.size, mediaType: XLSX_MEDIA_TYPE },
        }),
      )
      uploading = true
      const uploaded = await fetch(issued.uploadUrl, {
        method: 'PUT',
        body: file,
        credentials: 'same-origin',
        headers: { 'Content-Type': XLSX_MEDIA_TYPE },
      })
      if (!uploaded.ok) {
        setError(t('uploadFailed'))
        return
      }
      uploading = false
      setPreview(
        await unwrap(
          api.POST('/api/v1/adrs/bulk-imports/preview', {
            body: { uploadId: issued.uploadId },
          }),
        ),
      )
    } catch (cause) {
      if (uploading) setError(t('uploadFailed'))
      else if (cause instanceof ApiError && cause.code === 'conflict') setError(t('uploadExpired'))
      else
        setError((cause instanceof ApiError && cause.problem?.errors?.[0]?.message) || problemMessage(cause))
    } finally {
      inFlight.current = false
      setPending(null)
    }
  }

  async function confirmImport() {
    const importId = preview?.importId
    if (!importId || preview.errors.length || inFlight.current) return
    inFlight.current = true
    setError(null)
    setPending('commit')
    try {
      const created = await unwrap(
        api.POST('/api/v1/adrs/bulk-imports/{importId}/commit', {
          params: { path: { importId } },
        }),
      )
      setResult(created)
      void queryClient.invalidateQueries({ queryKey: ['adrs'] })
    } catch (cause) {
      setError((cause instanceof ApiError && cause.problem?.errors?.[0]?.message) || problemMessage(cause))
    } finally {
      inFlight.current = false
      setPending(null)
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">
        {result ? (
          <section aria-labelledby="import-result" className="rounded-2xl border bg-surface p-5 shadow-card">
            <h2 id="import-result" className="font-black text-brand">
              {t('result')}
            </h2>
            <p role="status" className="mt-2 text-sm">
              {t('created', { count: result.length })}
            </p>
            <ul className="my-4 divide-y overflow-hidden rounded-lg border bg-background">
              {result.map((row) => (
                <li key={row.code} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
                  <span className="text-muted">{t('row', { row: row.row })}</span>
                  <Link className="font-bold text-link hover:underline" href={`/adrs/${row.code}`}>
                    {`${row.code}@v${row.versionNo}`}
                  </Link>
                  <span className="min-w-0 flex-1 break-words">
                    {preview?.items.find((item) => item.adrKey === row.adrKey)?.title}
                  </span>
                  <AdrStatusBadge status={row.proposal ? 'proposal' : 'draft'} />
                </li>
              ))}
            </ul>
            <Button asChild variant="outline">
              <Link href="/adrs">{t('back')}</Link>
            </Button>
          </section>
        ) : (
          <>
            <section
              aria-labelledby="import-file"
              className="space-y-4 rounded-2xl border bg-surface p-5 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="import-file" className="font-black text-brand">
                  {t('fileSection')}
                </h2>
                <Button asChild variant="outline" size="toolbar">
                  <a href="/templates/adr-import-v1.xlsx" download="ADR-일괄-등록-템플릿.xlsx">
                    <Download aria-hidden className="size-4" />
                    {t('template')}
                  </a>
                </Button>
              </div>
              <Field label={t('file')} hint={t('hint')}>
                {(props) => (
                  <Input
                    {...props}
                    type="file"
                    accept=".xlsx"
                    disabled={pending !== null}
                    className="h-auto min-h-10 py-2 text-sm file:mr-3 file:font-bold"
                    onChange={(event) => {
                      setFile(event.currentTarget.files?.[0] ?? null)
                      setPreview(null)
                      setError(null)
                    }}
                  />
                )}
              </Field>
              <div className="flex flex-wrap justify-end gap-2">
                <Button asChild variant="outline">
                  <Link href="/adrs">{t('back')}</Link>
                </Button>
                <Button
                  type="button"
                  disabled={!file || pending !== null}
                  onClick={() => void validateFile()}
                >
                  {t('validate')}
                </Button>
              </div>
            </section>
            {error ? <Alert tone="error">{error}</Alert> : null}
            {pending === 'preview' ? (
              <div className="space-y-3 rounded-2xl border bg-surface p-5">
                <LoadingStatus label={t('validating')} />
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : null}
            {preview ? (
              <section
                aria-labelledby="import-preview"
                className="space-y-4 rounded-2xl border bg-surface p-5 shadow-card"
              >
                <h2 id="import-preview" className="font-black text-brand">
                  {t('preview')}
                </h2>
                <p role="status" className="text-sm text-muted">
                  {t('summary', {
                    count: preview.items.length,
                    errors: preview.errors.length,
                    warnings: preview.warnings.length,
                  })}
                </p>
                {preview.errors.length ? (
                  <IssueList issues={preview.errors} title={t('issues')} error />
                ) : null}
                {preview.warnings.length ? (
                  <IssueList issues={preview.warnings} title={t('warnings')} />
                ) : null}
                {preview.items.map((item) => (
                  <PreviewDetails
                    key={item.row}
                    item={item}
                    status={
                      preview.errors.some(
                        (issue) =>
                          issue.sheet === 'ADR' && issue.address?.match(/\d+$/)?.[0] === String(item.row),
                      )
                        ? t('issues')
                        : preview.warnings.some(
                              (issue) => issue.address?.match(/\d+$/)?.[0] === String(item.row),
                            )
                          ? t('warnings')
                          : t('ready')
                    }
                  />
                ))}
                <div className="flex justify-end">
                  {pending === 'commit' ? <LoadingStatus label={t('committing')} /> : null}
                  <Button
                    type="button"
                    disabled={!preview.importId || preview.errors.length > 0 || pending !== null}
                    onClick={() => void confirmImport()}
                  >
                    {t('commit', { count: preview.items.length })}
                  </Button>
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
      <aside className="rounded-2xl border bg-surface p-5">
        <h2 className="text-sm font-black text-brand">{t('steps')}</h2>
        <ol className="mt-4 space-y-4">
          {steps.map((label, index) => (
            <li
              key={label}
              aria-current={index === stage ? 'step' : undefined}
              className="flex items-center gap-3 text-sm font-bold"
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-9 place-items-center rounded-full',
                  index === stage ? 'bg-action text-white' : 'border bg-background text-muted',
                )}
              >
                {index === 0 ? <FileSpreadsheet className="size-4" /> : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  )
}

function IssueList({ issues, title, error }: { issues: Preview['errors']; title: string; error?: boolean }) {
  const t = useTranslations('adrs.import')
  return (
    <Alert tone={error ? 'error' : 'info'}>
      <p className="font-bold">{title}</p>
      <ul className="mt-1 space-y-1 break-words">
        {issues.map((issue, index) => (
          <li key={index}>
            <span className="font-mono">
              {issue.sheet ?? t('fileIssue')}
              {issue.address ? `!${issue.address}` : ''}
            </span>{' '}
            · {issue.message}
          </li>
        ))}
      </ul>
    </Alert>
  )
}

function PreviewDetails({ item, status }: { item: PreviewRow; status: string }) {
  const t = useTranslations('adrs.import')
  const text = (value: string) => value || t('empty')
  const list = (values: string[]) => (values.length ? values.join('\n') : t('empty'))
  const field = (label: string, content: ReactNode) => (
    <div className="min-w-0">
      <dt className="font-bold">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-muted">{content}</dd>
    </div>
  )
  return (
    <details className="rounded-lg border bg-background">
      <summary className="cursor-pointer px-4 py-3 text-sm">
        <strong className="break-words">{item.title}</strong>
        <span className="mx-2 text-muted">
          {t('row', { row: item.row })} · {item.adrKey}
        </span>
        <span className="mr-2 text-muted">{t('areaScope', { area: item.area, scope: item.scopeLabel })}</span>
        {item.proposal !== undefined ? (
          <AdrStatusBadge status={item.proposal ? 'proposal' : 'draft'} />
        ) : null}
        <span className="ml-2 text-muted">{status}</span>
        {item.selectedOptionName ? (
          <span className="mt-1 block break-words text-muted">
            {t('selected')} · {item.selectedOptionName}
          </span>
        ) : null}
      </summary>
      <dl className="grid gap-3 border-t px-4 py-3 text-sm">
        {field(t('context'), text(item.context))}
        {field(t('drivers'), list(item.drivers))}
        {field(
          t('options'),
          item.options.length ? (
            <ol className="grid list-decimal gap-2 pl-5">
              {item.options.map((option, index) => (
                <li key={index}>
                  <strong>{option.name}</strong>
                  {option.description ? <p>{option.description}</p> : null}
                  {option.pros.length ? (
                    <p>
                      {t('pros')} · {list(option.pros)}
                    </p>
                  ) : null}
                  {option.cons.length ? (
                    <p>
                      {t('cons')} · {list(option.cons)}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            t('empty')
          ),
        )}
        {field(t('selected'), text(item.selectedOptionName ?? ''))}
        {field(t('rationale'), text(item.rationale))}
        {field(t('positive'), list(item.consequences.positive))}
        {field(t('negative'), list(item.consequences.negative))}
        {field(t('risks'), list(item.consequences.risks))}
        {field(t('systems'), list(item.systems))}
        {field(t('technologies'), list(item.technologies))}
      </dl>
    </details>
  )
}
