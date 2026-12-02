'use client'

import type { Schemas } from '@tig/api-client'
import {
  AlertTriangle,
  Check,
  CloudUpload,
  GitBranch,
  Info,
  Lightbulb,
  Loader2,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { TechnologyCombobox, type CategoryOption } from '@/shared/ui/technology-combobox'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import { MarkdownField } from '@/shared/review/markdown-field'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { type DivisionOption, type Scope, ScopePicker, type ScopeCode } from '@/shared/review/scope-picker'
import { type SaveState, useAutosave } from '@/shared/review/use-autosave'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { type SystemRef, SystemCombobox } from '@/shared/ui/system-combobox'
import { UserRef } from '@/shared/ui/user-ref'
import { AdrGroundsPicker, SupersedesPicker } from './adr-pickers'
import { AdrStatusBadge } from './adr-status-badge'
import { LinesEditor } from './lines-editor'
import { type DraftOption, newOptionKey, OptionsEditor } from './options-editor'

type Version = Schemas['AdrVersionDto']
type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'

const TITLE_MAX = 120
const CONTEXT_MAX = 10_000
const RATIONALE_MAX = 10_000
const TECHNOLOGIES_MAX = 30
const CONSEQUENCE_KEYS = ['positive', 'negative', 'risks'] as const

interface Draft {
  title: string
  scope: Scope
  context: string
  drivers: string[]
  options: DraftOption[]
  decisionKey: string | null
  rationale: string
  consequences: { positive: string[]; negative: string[]; risks: string[] }
  technologies: { id: string; name: string }[]
  systems: SystemRef[]
  grounds: string[]
  supersedes: string[]
}

function draftOf(version: Version): Draft {
  const options = version.options.map((o) => ({
    key: newOptionKey(),
    no: o.no,
    name: o.name,
    description: o.description,
    pros: o.pros,
    cons: o.cons,
  }))
  return {
    title: version.title,
    scope:
      version.scope.kind === 'common'
        ? { kind: 'common' }
        : { kind: 'divisions', codes: (version.scope.codes ?? []) as ScopeCode[] },
    context: version.context,
    drivers: version.drivers,
    options,
    decisionKey: options.find((o) => o.no === version.decision?.optionNo)?.key ?? null,
    rationale: version.decision?.rationale ?? '',
    consequences: version.consequences,
    technologies: version.technologies,
    systems: version.systems,
    grounds: version.grounds.map((g) => g.citation),
    supersedes: version.supersedes.map((s) => s.code),
  }
}

const filled = (lines: string[]) => lines.map((l) => l.trim()).filter(Boolean)

/** 저장 본문. 이름 없는 대안과 빈 줄은 빼고, 결정은 보낸 대안의 번호(no:N) 또는 순서(index:N)로 가리킨다 */
function bodyOf(draft: Draft) {
  const sent = draft.options.filter((o) => o.name.trim())
  const index = sent.findIndex((o) => o.key === draft.decisionKey)
  const chosen = sent[index]
  return {
    title: draft.title,
    scope: draft.scope,
    context: draft.context,
    drivers: filled(draft.drivers),
    options: sent.map((o) => ({
      ...(o.no !== undefined ? { no: o.no } : {}),
      name: o.name.trim(),
      description: o.description,
      pros: filled(o.pros),
      cons: filled(o.cons),
    })),
    decision: chosen
      ? {
          optionKey: chosen.no !== undefined ? `no:${chosen.no}` : `index:${index}`,
          rationale: draft.rationale,
        }
      : null,
    consequences: {
      positive: filled(draft.consequences.positive),
      negative: filled(draft.consequences.negative),
      risks: filled(draft.consequences.risks),
    },
    technologyIds: draft.technologies.map((x) => x.id),
    systemIds: draft.systems.map((x) => x.id),
    grounds: draft.grounds,
    supersedes: draft.supersedes,
  }
}

/** ADR 편집기(004 US1·US2): 자동 저장·충돌 방지는 원칙·기준선 편집기와 같은 방식 */
export function AdrEditor({
  initial,
  divisions,
  writable,
  categories,
  systemDivisions,
  aiCheck,
}: {
  initial: Version
  divisions: DivisionOption[]
  writable: { common: boolean; divisions: ScopeCode[] }
  categories: CategoryOption[]
  systemDivisions: { code: DivisionCode; name: string }[]
  /** 007 AI 점검 패널 자리(app 계층이 끼운다) */
  aiCheck?: (ctx: {
    target: string
    editable: boolean
    addGround: (citation: string) => boolean
  }) => ReactNode
}) {
  const t = useTranslations('adrs.editor')
  const problem = useProblemMessage()
  const router = useRouter()
  const [version, setVersion] = useState(initial)
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial))
  const [conflict, setConflict] = useState<Version | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [actionError, setActionError] = useState<string | null>(null)
  const etag = useRef(initial.etag)
  const path = { code: initial.code, versionNo: initial.versionNo }
  const editable = version.permissions.edit
  // 승인본이 있는 개정 초안은 결정한 대안을 바꿀 수 없다(FR-013)
  const locked = version.latestApprovedVersionNo !== null && version.decision !== null

  const patch = useCallback(
    async (value: Draft, ifMatch = etag.current) => {
      const known = new Set(value.options.flatMap((o) => (o.no === undefined ? [] : [o.no])))
      const next = await unwrap(
        api.PATCH('/api/v1/adrs/{code}/versions/{versionNo}', {
          params: { path, header: { 'If-Match': ifMatch } },
          body: bodyOf(value),
        }),
      )
      etag.current = next.etag
      setVersion(next)
      setFieldErrors({})
      // 서버는 번호 없는 대안에 보낸 순서대로 다음 번호를 매긴다. 그 번호를 화면 대안에 붙인다.
      const fresh = next.options
        .map((o) => o.no)
        .filter((no) => !known.has(no))
        .sort((a, b) => a - b)
      const keys = value.options.filter((o) => o.no === undefined && o.name.trim()).map((o) => o.key)
      if (fresh.length > 0 && fresh.length === keys.length) {
        const numbering = new Map(keys.map((key, i) => [key, fresh[i]]))
        setDraft((d) => ({
          ...d,
          options: d.options.map((o) => (numbering.has(o.key) ? { ...o, no: numbering.get(o.key) } : o)),
        }))
      }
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
          setConflict(await unwrap(api.GET('/api/v1/adrs/{code}/versions/{versionNo}', { params: { path } })))
        } else if (error instanceof ApiError && error.code === 'validation') {
          setFieldErrors(
            Object.fromEntries((error.problem?.errors ?? []).map((e) => [e.field, e.message] as const)),
          )
        } else if (error instanceof ApiError && error.code === 'decision-locked') {
          setActionError(problem(error))
        }
        throw error
      }
    },
    [patch],
  )

  const beacon = useCallback(
    (value: Draft) => {
      void fetch(`/api/v1/adrs/${initial.code}/versions/${initial.versionNo}`, {
        method: 'PATCH',
        keepalive: true,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'If-Match': etag.current },
        body: JSON.stringify(bodyOf(value)),
      })
    },
    [initial.code, initial.versionNo],
  )

  const valid =
    draft.title.trim().length > 0 && (draft.scope.kind === 'common' || draft.scope.codes.length > 0)
  const { state, flush, markSaved } = useAutosave({
    value: draft,
    save,
    onBeforeUnload: beacon,
    enabled: editable && valid,
  })
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setConsequence = (key: keyof Draft['consequences'], lines: string[]) =>
    setDraft((d) => ({ ...d, consequences: { ...d.consequences, [key]: lines } }))
  const otherErrors = Object.entries(fieldErrors).filter(([field]) => field !== 'title')

  async function takeover() {
    setActionError(null)
    try {
      await flush()
      await unwrap(api.POST('/api/v1/adrs/{code}/takeover', { params: { path: { code: initial.code } } }))
      router.refresh()
    } catch (cause) {
      setActionError(problem(cause))
    }
  }

  return (
    <div className="flex w-full flex-col gap-8">
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-3 border-b bg-background/90 py-3 backdrop-blur">
        <span className="font-mono text-sm font-bold text-brand">{version.citation}</span>
        <AdrStatusBadge status={version.displayStatus} />
        <span className="text-xs font-bold text-muted">{version.area}</span>
        <SaveIndicator state={state} />
        <span className="ml-auto flex items-center gap-2">
          {version.permissions.takeover ? (
            <Button type="button" size="sm" variant="outline" onClick={() => void takeover()}>
              <UserCheck aria-hidden className="size-4" />
              {t('proposal.takeover')}
            </Button>
          ) : null}
          {version.permissions.requestReview ? (
            <RequestReviewButton
              area="adrs"
              version={version}
              divisionNames={Object.fromEntries(divisions.map((d) => [d.code, d.name]))}
              exception={version.conformance.map((c) => ({
                citation: c.citation,
                technology: c.technology.name,
                requirement: c.requirement,
              }))}
              beforeOpen={flush}
              onDone={() => router.push(`/adrs/${version.code}?v=${version.versionNo}`)}
            />
          ) : null}
        </span>
      </div>

      {aiCheck?.({
        target: version.citation,
        editable,
        addGround: (citation) => {
          if (draft.grounds.includes(citation)) return false
          set('grounds', [...draft.grounds, citation])
          return true
        },
      })}

      {version.proposal ? (
        <p
          role="note"
          className="flex items-start gap-2 rounded-2xl border border-st-waiver/40 bg-st-waiver/6 p-4 text-sm text-st-waiver"
        >
          <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t('proposal.waiting')}
        </p>
      ) : null}
      {!editable ? (
        <p role="alert" className="rounded-2xl border bg-surface p-4 text-sm text-muted">
          {version.status === 'in_review' ? t('lockedReview') : t('readOnly')}
        </p>
      ) : null}
      {actionError ? <Alert tone="error">{actionError}</Alert> : null}
      {editable ? <Problems problems={version.problems} /> : null}

      <SpringyInput
        label={t('field.title.label')}
        value={draft.title}
        maxLength={TITLE_MAX}
        disabled={!editable}
        error={fieldErrors['title']}
        onChange={(event) => set('title', event.target.value)}
      />

      <ScopePicker
        area="adrs"
        value={draft.scope}
        divisions={divisions}
        writable={writable}
        disabled={!editable}
        onChange={(scope) => set('scope', scope)}
      />

      <MarkdownField
        label={t('field.context.label')}
        hint={t('field.context.hint')}
        value={draft.context}
        maxLength={CONTEXT_MAX}
        disabled={!editable}
        error={fieldErrors['context']}
        rows={5}
        onChange={(value) => set('context', value)}
      />

      <LinesEditor
        label={t('drivers.label')}
        hint={t('drivers.hint')}
        value={draft.drivers}
        disabled={!editable}
        placeholder={t('drivers.placeholder')}
        addLabel={t('drivers.add')}
        removeLabel={(i) => t('drivers.remove', { n: i + 1 })}
        onChange={(drivers) => set('drivers', drivers)}
      />

      <OptionsEditor
        options={draft.options}
        decisionKey={draft.decisionKey}
        disabled={!editable}
        locked={locked}
        onChange={(options) =>
          setDraft((d) => ({
            ...d,
            options,
            decisionKey: options.some((o) => o.key === d.decisionKey) ? d.decisionKey : null,
          }))
        }
        onDecide={(key) => set('decisionKey', key)}
      />
      {locked && version.permissions.supersede ? (
        <Button asChild variant="outline" size="sm" className="-mt-5 w-fit">
          <Link href={`/adrs/${version.code}`}>
            <GitBranch aria-hidden className="size-4" />
            {t('options.supersede')}
          </Link>
        </Button>
      ) : null}

      <MarkdownField
        label={t('decision.label')}
        hint={draft.decisionKey ? t('decision.hint') : t('decision.none')}
        value={draft.rationale}
        maxLength={RATIONALE_MAX}
        disabled={!editable || !draft.decisionKey}
        error={fieldErrors['decision.rationale']}
        rows={4}
        onChange={(value) => set('rationale', value)}
      />

      <section aria-labelledby="adr-consequences" className="flex flex-col gap-3">
        <h2 id="adr-consequences" className="text-sm font-black text-brand">
          {t('consequences.label')}
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {CONSEQUENCE_KEYS.map((key) => (
            <LinesEditor
              key={key}
              compact
              tone={key === 'positive' ? 'positive' : key === 'negative' ? 'negative' : 'risk'}
              label={t(`consequences.${key}`)}
              value={draft.consequences[key]}
              disabled={!editable}
              placeholder={t('consequences.placeholder')}
              addLabel={t('consequences.add')}
              removeLabel={(i) => t('consequences.remove', { label: t(`consequences.${key}`), n: i + 1 })}
              onChange={(lines) => setConsequence(key, lines)}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="adr-technologies" className="flex flex-col gap-2">
        <h2 id="adr-technologies" className="text-sm font-black text-brand">
          {t('technologies.label')}
        </h2>
        <p className="-mt-1 text-xs text-muted">{t('technologies.hint')}</p>
        {draft.technologies.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {draft.technologies.map((tech) => {
              const conflicted = version.conformance.some((c) => c.technology.id === tech.id)
              return (
                <li
                  key={tech.id}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs font-bold',
                    conflicted && 'border-st-rejected/50 text-st-rejected',
                  )}
                >
                  {conflicted ? <ShieldAlert aria-hidden className="size-3.5" /> : null}
                  {tech.name}
                  {editable ? (
                    <button
                      type="button"
                      aria-label={t('technologies.remove', { name: tech.name })}
                      onClick={() =>
                        set(
                          'technologies',
                          draft.technologies.filter((x) => x.id !== tech.id),
                        )
                      }
                      className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                    >
                      <X aria-hidden className="size-3.5" />
                    </button>
                  ) : (
                    <span className="w-2" />
                  )}
                </li>
              )
            })}
          </ul>
        ) : null}
        {editable && draft.technologies.length < TECHNOLOGIES_MAX ? (
          <div className="max-w-md">
            <TechnologyCombobox
              key={draft.technologies.length}
              value={null}
              categories={categories}
              disabled={false}
              label={t('technologies.add')}
              onChange={(pick) =>
                draft.technologies.some((x) => x.id === pick.id)
                  ? undefined
                  : set('technologies', [...draft.technologies, { id: pick.id, name: pick.name }])
              }
            />
          </div>
        ) : null}
        <Conformance version={version} />
      </section>

      <section aria-labelledby="adr-systems" className="flex flex-col gap-2">
        <h2 id="adr-systems" className="text-sm font-black text-brand">
          {t('systems.label')}
        </h2>
        <p className="-mt-1 text-xs text-muted">{t('systems.hint')}</p>
        <SystemCombobox
          value={draft.systems}
          divisions={systemDivisions}
          disabled={!editable}
          onChange={(systems) => set('systems', systems)}
        />
      </section>

      <AdrGroundsPicker
        path={path}
        value={draft.grounds}
        current={version.grounds}
        disabled={!editable}
        onChange={(grounds) => set('grounds', grounds)}
      />

      <SupersedesPicker
        path={path}
        value={draft.supersedes}
        current={version.supersedes}
        disabled={!editable}
        onChange={(supersedes) => set('supersedes', supersedes)}
      />

      {otherErrors.length > 0 ? (
        <ul role="alert" className="flex flex-col gap-1 text-xs text-danger">
          {otherErrors.map(([field, message]) => (
            <li key={field}>
              <span className="font-mono">{field}</span> · {message}
            </li>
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
                { key: 'title', label: t('field.title.label'), before: conflict.title, after: draft.title },
                {
                  key: 'context',
                  label: t('field.context.label'),
                  before: conflict.context,
                  after: draft.context,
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

/** 기준선 대비(FR-008): 금지·퇴출 기한이 지난 기술이 있으면 예외 사유와 해당 기준선 검토자가 필요하다 */
function Conformance({ version }: { version: Version }) {
  const t = useTranslations('adrs.editor.conformance')
  if (version.technologies.length === 0) return null
  if (version.conformance.length === 0)
    return (
      <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-st-accepted">
        <Check aria-hidden className="size-3.5" />
        {t('ok')}
      </p>
    )
  return (
    <div
      role="status"
      className="mt-2 flex flex-col gap-2 rounded-xl border border-st-rejected/40 bg-st-rejected/5 p-4"
    >
      <p className="inline-flex items-center gap-1.5 text-sm font-bold text-st-rejected">
        <ShieldAlert aria-hidden className="size-4" />
        {t('title')}
      </p>
      <p className="text-xs leading-relaxed text-muted">{t('lead')}</p>
      <ul className="flex flex-col gap-1 text-xs">
        {version.conformance.map((c) => (
          <li key={`${c.citation}-${c.technology.id}`} className="flex flex-wrap items-center gap-x-2">
            <span className="font-bold">{c.technology.name}</span>
            <span className="font-bold text-st-rejected">{t(`level.${c.level}`)}</span>
            <span className="font-mono text-muted">{c.citation}</span>
            <span className="text-muted">· {c.requirement}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SaveIndicator({ state }: { state: SaveState }) {
  const t = useTranslations('adrs.editor.save')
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
  const t = useTranslations('adrs.editor.problems')
  if (problems.length === 0) return null
  return (
    <section aria-labelledby="adr-problems" className="flex flex-col gap-2 rounded-2xl border bg-surface p-4">
      <p id="adr-problems" className="text-sm font-bold text-brand">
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
