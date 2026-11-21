'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Check, CloudUpload, Loader2, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { StatusBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { ConflictDialog } from './conflict-dialog'
import { MarkdownField } from './markdown-field'
import { RequestReviewButton } from './request-review-button'
import { type SaveState, useAutosave } from './use-autosave'

type Version = Schemas['PrincipleVersionDto']
export type ScopeCode = NonNullable<Schemas['PrincipleScopeDto']['codes']>[number]
type Scope = { kind: 'common' } | { kind: 'divisions'; codes: ScopeCode[] }
export interface DivisionOption {
  code: ScopeCode
  name: string
}

interface Draft {
  name: string
  statement: string
  rationale: string
  implications: string
  scope: Scope
}

const FIELD_MAX = 10_000
const NAME_MAX = 120
const FIELDS = ['statement', 'rationale', 'implications'] as const

function draftOf(version: Version): Draft {
  return {
    name: version.name,
    statement: version.statement,
    rationale: version.rationale,
    implications: version.implications,
    scope:
      version.scope.kind === 'common'
        ? { kind: 'common' }
        : { kind: 'divisions', codes: (version.scope.codes ?? []) as ScopeCode[] },
  }
}

function SaveIndicator({ state }: { state: SaveState }) {
  const t = useTranslations('principles.editor.save')
  const icon = {
    idle: Check,
    saved: Check,
    dirty: CloudUpload,
    saving: Loader2,
    error: AlertTriangle,
    conflict: AlertTriangle,
  }[state]
  const Icon = icon
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-bold',
        state === 'error' || state === 'conflict' ? 'text-danger' : 'text-muted',
      )}
    >
      <Icon aria-hidden className={cn('size-3.5', state === 'saving' && 'animate-spin')} />
      {t(state)}
    </span>
  )
}

function ScopePicker({
  value,
  onChange,
  divisions,
  writable,
  disabled,
}: {
  value: Scope
  onChange: (scope: Scope) => void
  divisions: DivisionOption[]
  writable: { common: boolean; divisions: ScopeCode[] }
  disabled: boolean
}) {
  const t = useTranslations('principles.editor.scope')
  const codes = value.kind === 'divisions' ? value.codes : []
  const toggle = (code: ScopeCode) =>
    onChange({
      kind: 'divisions',
      codes: codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code],
    })
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="text-sm font-black text-brand">{t('label')}</legend>
      <p className="text-xs text-muted">{t('hint')}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={value.kind === 'common'}
          disabled={!writable.common && value.kind !== 'common'}
          onClick={() => onChange({ kind: 'common' })}
          className={cn(
            'h-9 rounded-full border px-4 text-sm font-bold transition-colors disabled:opacity-40',
            value.kind === 'common'
              ? 'border-primary bg-primary text-white'
              : 'bg-background hover:bg-surface-2',
          )}
        >
          {t('common')}
        </button>
        {divisions.map((d) => {
          const on = codes.includes(d.code)
          const can = writable.divisions.includes(d.code)
          return (
            <button
              key={d.code}
              type="button"
              aria-pressed={on}
              disabled={!can}
              title={can ? undefined : t('noPermission')}
              onClick={() => toggle(d.code)}
              className={cn(
                'h-9 rounded-full border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                on ? 'border-primary bg-primary/10 text-primary' : 'bg-background hover:bg-surface-2',
              )}
            >
              {d.name}
            </button>
          )
        })}
      </div>
      {value.kind === 'divisions' && codes.length === 0 ? (
        <p role="alert" className="text-xs text-danger">
          {t('empty')}
        </p>
      ) : null}
    </fieldset>
  )
}

function RelatedPicker({
  code,
  value,
  onChange,
  disabled,
}: {
  code: string
  value: Version['related']
  onChange: (citations: string[]) => void
  disabled: boolean
}) {
  const t = useTranslations('principles.editor.related')
  const [q, setQ] = useState('')
  const term = q.trim()
  const results = useQuery({
    queryKey: ['principle-related', term],
    enabled: term.length > 0,
    queryFn: () =>
      unwrap(api.GET('/api/v1/artifacts', { params: { query: { type: 'PRN', q: term, limit: 8 } } })),
  })
  const citations = value.map((l) => l.citation)
  const options = (results.data?.items ?? []).filter(
    (item) => item.code !== code && item.approvedVersionNo !== null,
  )
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-black text-brand">{t('label')}</p>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((link) => (
            <li
              key={link.citation}
              className="inline-flex items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs"
            >
              <span className="font-mono font-bold">{link.citation}</span>
              {link.title ? <span className="max-w-48 truncate text-muted">{link.title}</span> : null}
              <button
                type="button"
                disabled={disabled}
                aria-label={t('remove', { citation: link.citation })}
                onClick={() => onChange(citations.filter((c) => c !== link.citation))}
                className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted">{t('none')}</p>
      )}
      {disabled ? null : (
        <div className="relative max-w-md">
          <SpringyInput
            size="sm"
            label={t('search')}
            value={q}
            onChange={(event) => setQ(event.target.value)}
            trailing={<Search aria-hidden className="size-4 text-muted" />}
          />
          {term && options.length > 0 ? (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border bg-background shadow-card">
              {options.map((item) => {
                const citation = `${item.code}@v${item.approvedVersionNo}`
                const picked = citations.includes(citation)
                return (
                  <li key={item.code}>
                    <button
                      type="button"
                      disabled={picked}
                      onClick={() => {
                        onChange([...citations, citation])
                        setQ('')
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface-2 disabled:opacity-50"
                    >
                      <span className="font-mono text-xs font-bold">{citation}</span>
                      <span className="truncate">{item.title}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  )
}

export function PrincipleEditor({
  initial,
  divisions,
  writable,
}: {
  initial: Version
  divisions: DivisionOption[]
  writable: { common: boolean; divisions: ScopeCode[] }
}) {
  const t = useTranslations('principles.editor')
  const router = useRouter()
  const [version, setVersion] = useState(initial)
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const etag = useRef(initial.etag)
  const path = { code: initial.code, versionNo: initial.versionNo }
  const editable = version.permissions.edit

  const patch = useCallback(
    async (body: Partial<Draft> & { relatedCitations?: string[] }, ifMatch = etag.current) => {
      const next = await unwrap(
        api.PATCH('/api/v1/principles/{code}/versions/{versionNo}', {
          params: { path, header: { 'If-Match': ifMatch } },
          body,
        }),
      )
      etag.current = next.etag
      setVersion(next)
      setFieldErrors({})
      return next
    },
    [initial.code, initial.versionNo],
  )

  const save = useCallback(
    async (value: Draft) => {
      try {
        await patch(value)
      } catch (error) {
        if (error instanceof ApiError && error.code === 'conflict') {
          setConflict(
            await unwrap(api.GET('/api/v1/principles/{code}/versions/{versionNo}', { params: { path } })),
          )
        } else if (error instanceof ApiError && error.code === 'validation') {
          setFieldErrors(
            Object.fromEntries((error.problem?.errors ?? []).map((e) => [e.field, e.message] as const)),
          )
        }
        throw error
      }
    },
    [patch],
  )

  const beacon = useCallback(
    (value: Draft) => {
      void fetch(`/api/v1/principles/${initial.code}/versions/${initial.versionNo}`, {
        method: 'PATCH',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify(value),
      })
    },
    [initial.code, initial.versionNo],
  )

  const valid = draft.scope.kind === 'common' || draft.scope.codes.length > 0
  const { state, flush, markSaved } = useAutosave({
    value: draft,
    save,
    onBeforeUnload: beacon,
    enabled: editable && valid,
  })

  const conflictFields = useMemo(
    () =>
      conflict
        ? [
            { key: 'name', label: t('name'), before: conflict.name, after: draft.name },
            ...FIELDS.map((f) => ({
              key: f,
              label: t(`field.${f}.label`),
              before: conflict[f],
              after: draft[f],
            })),
          ]
        : [],
    [conflict, draft, t],
  )

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="sticky top-16 z-10 -mx-4 flex flex-wrap items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <span className="font-mono text-sm font-bold text-brand">{version.citation}</span>
        <StatusBadge status={version.status} />
        <SaveIndicator state={state} />
        <span className="ml-auto flex items-center gap-2">
          {version.permissions.requestReview ? (
            <RequestReviewButton
              version={version}
              divisionNames={Object.fromEntries(divisions.map((d) => [d.code, d.name]))}
              beforeOpen={flush}
              onDone={() => router.push(`/principles/${version.code}?v=${version.versionNo}`)}
            />
          ) : null}
          <Button asChild variant="outline" size="sm">
            <Link href={`/principles/${version.code}`}>{t('toDetail')}</Link>
          </Button>
        </span>
      </div>

      {!editable ? (
        <p role="alert" className="rounded-2xl border bg-surface p-4 text-sm text-muted">
          {version.status === 'in_review' ? t('lockedReview') : t('readOnly')}
        </p>
      ) : null}

      <SpringyInput
        label={t('name')}
        value={draft.name}
        maxLength={NAME_MAX}
        disabled={!editable}
        error={fieldErrors['name']}
        onChange={(event) => set('name', event.target.value)}
      />

      {FIELDS.map((field) => (
        <MarkdownField
          key={field}
          label={t(`field.${field}.label`)}
          hint={t(`field.${field}.hint`)}
          value={draft[field]}
          maxLength={FIELD_MAX}
          disabled={!editable}
          error={fieldErrors[field]}
          rows={field === 'statement' ? 4 : 6}
          onChange={(value) => set(field, value)}
        />
      ))}

      <ScopePicker
        value={draft.scope}
        divisions={divisions}
        writable={writable}
        disabled={!editable}
        onChange={(scope) => set('scope', scope)}
      />

      <RelatedPicker
        code={version.code}
        value={version.related}
        disabled={!editable}
        onChange={(relatedCitations) => void patch({ relatedCitations })}
      />

      <section className="flex flex-col gap-2 border-t pt-6">
        <p className="text-sm font-black text-brand">{t('editors')}</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {version.editors.map((user) => (
            <li key={user.id}>
              <UserRef user={user} />
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{t('editorsHint')}</p>
      </section>

      <ConflictDialog
        open={conflict !== null}
        fields={conflictFields}
        onUseLatest={() => {
          if (!conflict) return
          etag.current = conflict.etag
          const latest = draftOf(conflict)
          setVersion(conflict)
          setDraft(latest)
          markSaved(latest)
          setConflict(null)
        }}
        onKeepMine={() => {
          if (!conflict) return
          const mine = draft
          setConflict(null)
          void patch(mine, conflict.etag).then(() => markSaved(mine))
        }}
      />
    </div>
  )
}
