'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Check, CloudUpload, Loader2, Search, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { StatusBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import { MarkdownField } from '@/shared/review/markdown-field'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { ScopePicker } from '@/shared/review/scope-picker'
import { type SaveState, useAutosave } from '@/shared/review/use-autosave'
import { LegacyBadge } from './actionable-body'
import {
  type ActionableDraft,
  ActionableFields,
  isFilled,
  REQUIRED,
  SECTION_OF_FIELD,
} from './actionable-fields'
import { V1_FIELD_OF, v2Texts } from './principle-sections'

type Version = Schemas['PrincipleVersionDto']
export type { DivisionOption, Scope, ScopeCode } from '@/shared/review/scope-picker'
import type { DivisionOption, Scope, ScopeCode } from '@/shared/review/scope-picker'

interface DraftBase {
  name: string
  scope: Scope
}
/** 이전 형식(`principle@1`) 초안: 010 이전에 만든 초안만 */
interface LegacyDraft extends DraftBase {
  statement: string
  rationale: string
  implications: string
}
type ActionableDraftFull = DraftBase & ActionableDraft
type Draft = LegacyDraft | ActionableDraftFull

const FIELD_MAX = 10_000
const NAME_MAX = 120
const FIELDS = ['statement', 'rationale', 'implications'] as const

const isActionableDraft = (draft: Draft): draft is ActionableDraftFull => 'problem' in draft

function draftOf(version: Version): Draft {
  const base: DraftBase = {
    name: version.name,
    scope:
      version.scope.kind === 'common'
        ? { kind: 'common' }
        : { kind: 'divisions', codes: (version.scope.codes ?? []) as ScopeCode[] },
  }
  if (version.bodySchema === 'principle@2') {
    const a = version.actionable
    return {
      ...base,
      statement: a?.statement ?? version.statement,
      problem: a?.problem ?? '',
      benefits: a?.benefits ?? [],
      dos: a?.dos ?? [],
      donts: a?.donts ?? [],
      checks: a?.checks ?? [],
      exceptions: { conditions: a?.exceptions.conditions ?? '', process: a?.exceptions.process ?? '' },
      impacts: {
        organization: a?.impacts.organization ?? '',
        technology: a?.impacts.technology ?? '',
        cost: a?.impacts.cost ?? '',
      },
    }
  }
  return {
    ...base,
    statement: version.statement,
    rationale: version.rationale,
    implications: version.implications,
  }
}

/** 충돌 대화상자 칸: 구역 글 단위로 비교한다 */
function conflictTexts(draft: Draft): Record<string, string> {
  if (isActionableDraft(draft)) return v2Texts(draft)
  return { statement: draft.statement, problem: draft.rationale, dos: draft.implications }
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
  const tp = useTranslations('principles')
  const router = useRouter()
  const [version, setVersion] = useState(initial)
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const etag = useRef(initial.etag)
  const path = { code: initial.code, versionNo: initial.versionNo }
  const editable = version.permissions.edit

  const showErrors = useCallback((errors: { field: string; message: string }[]) => {
    setFieldErrors(Object.fromEntries(errors.map((e) => [e.field, e.message] as const)))
    const first = errors.map((e) => SECTION_OF_FIELD[e.field]).find(Boolean)
    if (first)
      requestAnimationFrame(() =>
        document.getElementById(`section-${first}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
      )
  }, [])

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
          showErrors(error.problem?.errors ?? [])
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

  const conflictFields = useMemo(() => {
    if (!conflict) return []
    const before = conflictTexts(draftOf(conflict))
    const after = conflictTexts(draft)
    const legacy = !isActionableDraft(draft)
    return [
      { key: 'name', label: t('name'), before: conflict.name, after: draft.name },
      ...Object.keys(after).map((key) => {
        const v1 = V1_FIELD_OF[key as keyof typeof V1_FIELD_OF]
        return {
          key,
          label: legacy && v1 ? t(`field.${v1}.label`) : tp(`sections.${key}`),
          before: before[key] ?? '',
          after: after[key] ?? '',
        }
      }),
    ]
  }, [conflict, draft, t, tp])

  const actionable = isActionableDraft(draft) ? draft : null
  const required = actionable
    ? [draft.name.trim().length > 0, ...REQUIRED.map((key) => isFilled(actionable, key))]
    : []
  const done = required.filter(Boolean).length

  const set = (change: Partial<LegacyDraft> | Partial<ActionableDraftFull>) =>
    setDraft((d) => ({ ...d, ...change }))

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-3 border-b bg-background/90 py-3 backdrop-blur">
        <span className="font-mono text-sm font-bold text-brand">{version.citation}</span>
        <StatusBadge status={version.status} />
        <SaveIndicator state={state} />
        {actionable ? (
          <span className="inline-flex items-center gap-2 text-xs font-bold text-muted">
            <span
              role="progressbar"
              aria-label={t('v2.progressLabel')}
              aria-valuemin={0}
              aria-valuemax={required.length}
              aria-valuenow={done}
              className="block h-1.5 w-16 overflow-hidden rounded-full bg-surface-2"
            >
              <span
                className={cn(
                  'block h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none',
                  done === required.length ? 'bg-st-accepted' : 'bg-primary',
                )}
                style={{ width: `${(done / required.length) * 100}%` }}
              />
            </span>
            <span className="tabular-nums">{t('v2.progress', { done, total: required.length })}</span>
          </span>
        ) : (
          <LegacyBadge />
        )}
        <span className="ml-auto flex items-center gap-2">
          {version.permissions.requestReview ? (
            <RequestReviewButton
              version={version}
              divisionNames={Object.fromEntries(divisions.map((d) => [d.code, d.name]))}
              beforeOpen={flush}
              onInvalid={showErrors}
              onDone={() => router.push(`/principles/${version.code}?v=${version.versionNo}`)}
            />
          ) : null}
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
        onChange={(event) => set({ name: event.target.value })}
      />

      {actionable ? (
        <ActionableFields
          draft={actionable}
          errors={fieldErrors}
          disabled={!editable}
          onChange={(change) => set(change)}
        />
      ) : (
        <>
          <p className="text-xs text-muted">{t('legacyNotice')}</p>
          {FIELDS.map((field) => (
            <MarkdownField
              key={field}
              label={t(`field.${field}.label`)}
              hint={t(`field.${field}.hint`)}
              value={isActionableDraft(draft) ? '' : draft[field]}
              maxLength={FIELD_MAX}
              disabled={!editable}
              error={fieldErrors[field]}
              rows={field === 'statement' ? 4 : 6}
              onChange={(value) => set({ [field]: value })}
            />
          ))}
        </>
      )}

      <ScopePicker
        value={draft.scope}
        divisions={divisions}
        writable={writable}
        disabled={!editable}
        onChange={(scope) => set({ scope })}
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
