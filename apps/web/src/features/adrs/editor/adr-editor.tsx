'use client'

import { GitBranch, Lightbulb, UserCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import type { DivisionCode } from '@/shared/lib/divisions'
import { routes } from '@/shared/lib/routes'
import { ConflictDialog } from '@/shared/review/conflict-dialog'
import { MarkdownField } from '@/shared/review/markdown-field'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { type DivisionOption, ScopePicker, type ScopeCode } from '@/shared/review/scope-picker'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import type { CategoryOption } from '@/shared/ui/technology-combobox'
import { UserRef } from '@/shared/ui/user-ref'
import { AdrGroundsPicker, SupersedesPicker } from '../adr-pickers'
import { AdrStatusBadge } from '../adr-status-badge'
import { LinesEditor } from '../lines-editor'
import { OptionsEditor } from '../options-editor'
import { CONSEQUENCE_KEYS, CONTEXT_MAX, RATIONALE_MAX, TITLE_MAX, type Version } from './draft'
import { SaveIndicator } from '@/shared/review/save-indicator'
import { FieldErrorList, Problems } from './editor-chrome'
import { TechnologiesField } from './technologies-field'
import { useAdrDraft } from './use-adr-draft'

type SystemDivision = { code: DivisionCode; name: string }

const CONSEQUENCE_TONE = { positive: 'positive', negative: 'negative', risks: 'risk' } as const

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
  systemDivisions: SystemDivision[]
  /** AI 점검 패널 자리(app 계층이 끼운다) */
  aiCheck?: (ctx: {
    target: string
    editable: boolean
    addGround: (citation: string) => boolean
  }) => ReactNode
}) {
  const t = useTranslations('adrs.editor')
  const problem = useProblemMessage()
  const router = useRouter()
  const {
    version,
    draft,
    setDraft,
    set,
    editable,
    conflict,
    fieldErrors,
    actionError,
    setActionError,
    saveState,
    flush,
    takeLatest,
    keepMine,
  } = useAdrDraft(initial)
  const path = { code: initial.code, versionNo: initial.versionNo }
  // 승인본이 있는 개정 초안은 결정한 대안을 바꿀 수 없다
  const locked = version.latestApprovedVersionNo !== null && version.decision !== null
  const otherErrors = Object.entries(fieldErrors).filter(([field]) => field !== 'title')

  async function takeover() {
    setActionError(null)
    try {
      if (!(await flush())) return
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
        <SaveIndicator area="adrs" state={saveState} />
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
                requirementKey: c.requirementKey,
              }))}
              beforeOpen={flush}
              onDone={() => router.push(routes.adrs.detail(version.code, version.versionNo))}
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
          <Link href={routes.adrs.detail(version.code)}>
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
              tone={CONSEQUENCE_TONE[key]}
              label={t(`consequences.${key}`)}
              value={draft.consequences[key]}
              disabled={!editable}
              placeholder={t('consequences.placeholder')}
              addLabel={t('consequences.add')}
              removeLabel={(i) => t('consequences.remove', { label: t(`consequences.${key}`), n: i + 1 })}
              onChange={(lines) => set('consequences', { ...draft.consequences, [key]: lines })}
            />
          ))}
        </div>
      </section>

      <TechnologiesField
        value={draft.technologies}
        version={version}
        categories={categories}
        editable={editable}
        onChange={(technologies) => set('technologies', technologies)}
      />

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

      <FieldErrorList errors={otherErrors} />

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
        onUseLatest={takeLatest}
        onKeepMine={keepMine}
      />
    </div>
  )
}
