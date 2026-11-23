'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Check, CloudUpload, Info, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import { MarkdownField } from '@/shared/review/markdown-field'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { type DivisionOption, type Scope, ScopePicker, type ScopeCode } from '@/shared/review/scope-picker'
import { type SaveState, useAutosave } from '@/shared/review/use-autosave'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { StatusBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { BasePicker, GroundsPicker } from './reference-pickers'
import type { CategoryOption } from '@/shared/ui/technology-combobox'
import { type DraftItem, ItemsEditor, newKey, specStateOf, specsOf } from './items-editor'

type Version = Schemas['BaselineVersionDto']

interface Draft {
  name: string
  overview: string
  scope: Scope
  grounds: string[]
  base: string | null
  items: DraftItem[]
}

const OVERVIEW_MAX = 10_000
const NAME_MAX = 120

const ownItems = (version: Version) => version.items.filter((i) => i.origin !== 'inherited')

function draftOf(version: Version): Draft {
  return {
    name: version.name,
    overview: version.overview,
    scope:
      version.scope.kind === 'common'
        ? { kind: 'common' }
        : { kind: 'divisions', codes: (version.scope.codes ?? []) as ScopeCode[] },
    grounds: version.grounds.map((g) => g.citation),
    base: version.base?.citation ?? null,
    items: ownItems(version).map((item) => ({
      key: newKey(),
      no: item.no,
      technologyId: item.technology.id,
      technologyName: item.technology.name,
      categoryId: item.category.id,
      minVersion: item.minVersion ?? '',
      maxVersion: item.maxVersion ?? '',
      level: item.level,
      sunsetOn: item.sunsetOn ?? '',
      description: item.description,
      replacementNo: item.replacementNo,
      open: item.description.length > 0,
      relations: item.technology.relations,
      ...specStateOf(item.specs),
    })),
  }
}

/** 저장 본문(화면 전용 칸과 미완성 항목은 뺀다) */
function bodyOf(draft: Draft, categories: readonly CategoryOption[]) {
  return {
    name: draft.name,
    overview: draft.overview,
    scope: draft.scope,
    grounds: draft.grounds,
    base: draft.scope.kind === 'divisions' ? draft.base : null,
    items: draft.items
      .filter((i) => i.technologyId && i.categoryId)
      .map((i) => ({
        ...(i.no !== undefined ? { no: i.no } : {}),
        technologyId: i.technologyId,
        categoryId: i.categoryId,
        minVersion: i.minVersion.trim() || null,
        maxVersion: i.maxVersion.trim() || null,
        level: i.level,
        sunsetOn: i.level === 'sunset' && i.sunsetOn ? i.sunsetOn : null,
        description: i.description,
        replacementNo: i.replacementNo,
        specs: specsOf(i, categories),
      })),
  }
}

function SaveIndicator({ state }: { state: SaveState }) {
  const t = useTranslations('baselines.editor.save')
  const Icon = {
    idle: Check,
    saved: Check,
    dirty: CloudUpload,
    saving: Loader2,
    error: AlertTriangle,
    conflict: AlertTriangle,
  }[state]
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

function Problems({ problems }: { problems: Version['problems'] }) {
  const t = useTranslations('baselines.editor.problems')
  if (problems.length === 0) return null
  return (
    <section
      aria-labelledby="baseline-problems"
      className="flex flex-col gap-2 rounded-2xl border bg-surface p-4"
    >
      <p id="baseline-problems" className="text-sm font-bold text-brand">
        {t('title')}
      </p>
      <ul className="flex flex-col gap-1.5">
        {problems.map((p) => (
          <li
            key={p.type}
            className={cn('flex items-start gap-2 text-sm', p.blocking ? 'text-danger' : 'text-muted')}
          >
            {p.blocking ? (
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            ) : (
              <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            )}
            <span>
              {p.blocking ? null : <span className="mr-1 font-bold">{t('warning')}</span>}
              {p.message}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function BaselineEditor({
  initial,
  divisions,
  writable,
  categories,
}: {
  initial: Version
  divisions: DivisionOption[]
  writable: { common: boolean; divisions: ScopeCode[] }
  categories: CategoryOption[]
}) {
  const t = useTranslations('baselines.editor')
  const router = useRouter()
  const [version, setVersion] = useState(initial)
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const etag = useRef(initial.etag)
  const path = { code: initial.code, versionNo: initial.versionNo }
  const editable = version.permissions.edit

  const patch = useCallback(
    async (value: Draft, ifMatch = etag.current) => {
      const known = new Set(value.items.flatMap((i) => (i.no === undefined ? [] : [i.no])))
      const next = await unwrap(
        api.PATCH('/api/v1/baselines/{code}/versions/{versionNo}', {
          params: { path, header: { 'If-Match': ifMatch } },
          body: bodyOf(value, categories),
        }),
      )
      etag.current = next.etag
      setVersion(next)
      setFieldErrors({})
      // 서버는 번호 없는 항목에 보낸 순서대로 다음 번호를 매긴다. 그 번호를 화면 항목에 붙인다.
      const fresh = ownItems(next)
        .map((i) => i.no)
        .filter((no) => !known.has(no))
        .sort((a, b) => a - b)
      const sentNew = bodyOf(value, categories).items.length - known.size
      if (fresh.length > 0 && fresh.length === sentNew) {
        const keys = value.items
          .filter((i) => i.no === undefined && i.technologyId && i.categoryId)
          .map((i) => i.key)
        const numbering = new Map(keys.map((key, index) => [key, fresh[index]]))
        setDraft((d) => ({
          ...d,
          items: d.items.map((i) => (numbering.has(i.key) ? { ...i, no: numbering.get(i.key) } : i)),
        }))
      }
      return next
    },
    [initial.code, initial.versionNo, categories],
  )

  const save = useCallback(
    async (value: Draft) => {
      try {
        await patch(value)
      } catch (error) {
        if (error instanceof ApiError && error.code === 'conflict') {
          setConflict(
            await unwrap(api.GET('/api/v1/baselines/{code}/versions/{versionNo}', { params: { path } })),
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
      void fetch(`/api/v1/baselines/${initial.code}/versions/${initial.versionNo}`, {
        method: 'PATCH',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify(bodyOf(value, categories)),
      })
    },
    [initial.code, initial.versionNo, categories],
  )

  const valid = draft.scope.kind === 'common' || draft.scope.codes.length > 0
  const { state, flush, markSaved } = useAutosave({
    value: draft,
    save,
    onBeforeUnload: beacon,
    enabled: editable && valid,
  })

  const flagged = useMemo(
    () => new Set(version.problems.filter((p) => p.blocking).flatMap((p) => p.itemNos)),
    [version.problems],
  )
  const inherited = version.items.filter((i) => i.origin === 'inherited')
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const itemErrors = Object.entries(fieldErrors).filter(([field]) => field.startsWith('items.'))

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-3 border-b bg-background/90 py-3 backdrop-blur">
        <span className="font-mono text-sm font-bold text-brand">{version.citation}</span>
        <StatusBadge status={version.status} />
        <SaveIndicator state={state} />
        <span className="ml-auto flex items-center gap-2">
          {version.permissions.requestReview ? (
            <RequestReviewButton
              area="baselines"
              version={version}
              divisionNames={Object.fromEntries(divisions.map((d) => [d.code, d.name]))}
              beforeOpen={flush}
              onDone={() => router.push(`/baselines/${version.code}?v=${version.versionNo}`)}
            />
          ) : null}
        </span>
      </div>

      {!editable ? (
        <p role="alert" className="rounded-2xl border bg-surface p-4 text-sm text-muted">
          {version.status === 'in_review' ? t('lockedReview') : t('readOnly')}
        </p>
      ) : null}

      {editable ? <Problems problems={version.problems} /> : null}

      <SpringyInput
        label={t('name')}
        value={draft.name}
        maxLength={NAME_MAX}
        disabled={!editable}
        error={fieldErrors['name']}
        onChange={(event) => set('name', event.target.value)}
      />

      <MarkdownField
        label={t('field.overview.label')}
        hint={t('field.overview.hint')}
        value={draft.overview}
        maxLength={OVERVIEW_MAX}
        disabled={!editable}
        error={fieldErrors['overview']}
        rows={4}
        onChange={(value) => set('overview', value)}
      />

      <ScopePicker
        area="baselines"
        value={draft.scope}
        divisions={divisions}
        writable={writable}
        disabled={!editable}
        onChange={(scope) =>
          setDraft((d) => ({ ...d, scope, base: scope.kind === 'common' ? null : d.base }))
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <GroundsPicker
          path={path}
          value={draft.grounds}
          current={version.grounds}
          disabled={!editable}
          onChange={(grounds) => set('grounds', grounds)}
        />
        <BasePicker
          path={path}
          value={draft.base}
          scopeKind={draft.scope.kind}
          disabled={!editable}
          onChange={(base) => set('base', base)}
        />
      </div>
      {fieldErrors['grounds'] || fieldErrors['base'] ? (
        <p role="alert" className="text-xs text-danger">
          {fieldErrors['grounds'] ?? fieldErrors['base']}
        </p>
      ) : null}

      <ItemsEditor
        items={draft.items}
        inherited={inherited}
        views={version.items}
        categories={categories}
        disabled={!editable}
        flaggedNos={flagged}
        onChange={(items) => set('items', items)}
      />
      {itemErrors.length > 0 ? (
        <ul role="alert" className="flex flex-col gap-1 text-xs text-danger">
          {itemErrors.map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      ) : null}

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
        fields={
          conflict
            ? [
                { key: 'name', label: t('name'), before: conflict.name, after: draft.name },
                {
                  key: 'overview',
                  label: t('field.overview.label'),
                  before: conflict.overview,
                  after: draft.overview,
                },
              ]
            : []
        }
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
