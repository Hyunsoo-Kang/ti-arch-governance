'use client'

import { useTranslations } from 'next-intl'
import { hasResponse, IMPACT_ICONS, IMPACT_KEYS } from '../body/body-model'
import { type ActionableDraft, isFilled, LIMITS, type RequiredKey } from './actionable-draft'
import { EditorSection, Need, TextBox } from './field-parts'
import { ListField } from './list-field'
import { ResponseFields } from './response-fields'
import { ResponseAi } from './response-ai'

export interface AiDraftTarget {
  code: string
  versionNo: number
  beforeRun: () => Promise<boolean>
}

export function ActionableFields({
  draft,
  onChange,
  errors,
  disabled,
  requirement,
  ai,
}: {
  draft: ActionableDraft
  onChange: (patch: Partial<ActionableDraft>) => void
  errors: Record<string, string>
  disabled: boolean
  /** 요구사항 원칙(061)이면 대응 전략 구역을 보인다 */
  requirement: boolean
  /** 069 AI 대응 전략 초안(AI가 켜져 있고 고칠 수 있을 때) */
  ai?: AiDraftTarget | null
}) {
  const t = useTranslations('principles.editor.v2.sections')
  const need = (key: RequiredKey) => <Need required done={isFilled(draft, key)} />

  if (requirement)
    return (
      <RequirementFields
        draft={draft}
        onChange={onChange}
        errors={errors}
        disabled={disabled}
        ai={ai ?? null}
      />
    )

  return (
    <div className="flex flex-col gap-8">
      <EditorSection
        id="statement"
        n={1}
        title={t('statement.title')}
        guide={t('statement.guide')}
        need={need('statement')}
      >
        <TextBox
          label={t('statement.title')}
          value={draft.statement}
          max={LIMITS.statement}
          rows={2}
          large
          required
          placeholder={t('statement.placeholder')}
          error={errors['statement']}
          disabled={disabled}
          onChange={(statement) => onChange({ statement })}
        />
      </EditorSection>

      <EditorSection
        id="why"
        n={2}
        title={t('why.title')}
        guide={t('why.guide')}
        need={<Need required done={isFilled(draft, 'problem') && isFilled(draft, 'benefits')} />}
      >
        <TextBox
          label={t('problem.label')}
          value={draft.problem}
          max={LIMITS.problem}
          rows={3}
          required
          placeholder={t('problem.placeholder')}
          error={errors['problem']}
          disabled={disabled}
          onChange={(problem) => onChange({ problem })}
        />
        <ListField
          kind="benefits"
          label={t('benefits.label')}
          placeholder={t('benefits.placeholder')}
          items={draft.benefits}
          required
          error={errors['benefits']}
          disabled={disabled}
          onChange={(benefits) => onChange({ benefits })}
        />
      </EditorSection>

      <EditorSection
        id="practice"
        n={3}
        title={t('practice.title')}
        guide={t('practice.guide')}
        need={need('dos')}
      >
        <div className="grid gap-5 xl:grid-cols-2">
          <ListField
            kind="dos"
            label={t('dos.label')}
            placeholder={t('dos.placeholder')}
            items={draft.dos}
            required
            error={errors['dos']}
            disabled={disabled}
            onChange={(dos) => onChange({ dos })}
          />
          <ListField
            kind="donts"
            label={t('donts.label')}
            placeholder={t('donts.placeholder')}
            items={draft.donts}
            error={errors['donts']}
            disabled={disabled}
            onChange={(donts) => onChange({ donts })}
          />
        </div>
      </EditorSection>

      <EditorSection
        id="checks"
        n={4}
        title={t('checks.title')}
        guide={t('checks.guide')}
        need={need('checks')}
      >
        <ListField
          kind="checks"
          label={t('checks.label')}
          placeholder={t('checks.placeholder')}
          items={draft.checks}
          required
          error={errors['checks']}
          disabled={disabled}
          onChange={(checks) => onChange({ checks })}
        />
      </EditorSection>

      <EditorSection
        id="exceptions"
        n={5}
        title={t('exceptions.title')}
        guide={t('exceptions.guide')}
        need={<Need required={false} done={false} />}
        error={errors['exceptions']}
      >
        <TextBox
          label={t('exceptions.conditions')}
          value={draft.exceptions.conditions}
          max={LIMITS.conditions}
          placeholder={t('exceptions.conditionsPlaceholder')}
          disabled={disabled}
          onChange={(conditions) => onChange({ exceptions: { ...draft.exceptions, conditions } })}
        />
        <TextBox
          label={t('exceptions.process')}
          value={draft.exceptions.process}
          max={LIMITS.process}
          rows={2}
          placeholder={t('exceptions.processPlaceholder')}
          disabled={disabled}
          onChange={(process) => onChange({ exceptions: { ...draft.exceptions, process } })}
        />
      </EditorSection>

      <EditorSection
        id="impacts"
        n={6}
        title={t('impacts.title')}
        guide={t('impacts.guide')}
        need={need('impacts')}
        error={errors['impacts']}
      >
        <div className="grid gap-4 xl:grid-cols-3">
          {IMPACT_KEYS.map((key) => {
            const Icon = IMPACT_ICONS[key]
            return (
              <div key={key} className="relative">
                <Icon
                  aria-hidden
                  strokeWidth={1.75}
                  className="pointer-events-none absolute top-0.5 right-0 size-4 text-link"
                />
                <TextBox
                  label={t(`impacts.${key}`)}
                  value={draft.impacts[key]}
                  max={LIMITS.impact}
                  rows={3}
                  placeholder={t(`impacts.${key}Placeholder`)}
                  disabled={disabled}
                  onChange={(value) => onChange({ impacts: { ...draft.impacts, [key]: value } })}
                />
              </div>
            )
          })}
        </div>
      </EditorSection>

      {hasResponse(draft.response) ? (
        <p role="status" className="rounded-2xl border border-st-needs/40 bg-st-needs/8 p-4 text-sm">
          {t('response.dropped')}
        </p>
      ) : null}
    </div>
  )
}

/**
 * 요구사항 원칙(062): 요구사항 · 출처 · 세부 요구사항 · 준수 확인 질문 · 대응 전략.
 * 기대 효과·하지 않는다·예외·영향은 숨긴다(값은 그대로 남는다)
 */
function RequirementFields({
  draft,
  onChange,
  errors,
  disabled,
  ai,
}: {
  draft: ActionableDraft
  onChange: (patch: Partial<ActionableDraft>) => void
  errors: Record<string, string>
  disabled: boolean
  ai: AiDraftTarget | null
}) {
  const t = useTranslations('principles.editor.v2.sections')
  const r = useTranslations('principles.editor.v2.requirement')
  return (
    <div className="flex flex-col gap-8">
      <EditorSection
        id="statement"
        n={1}
        title={r('statement.title')}
        guide={r('statement.guide')}
        need={<Need required done={isFilled(draft, 'statement')} />}
      >
        <TextBox
          label={r('statement.title')}
          value={draft.statement}
          max={LIMITS.statement}
          rows={2}
          large
          required
          placeholder={r('statement.placeholder')}
          error={errors['statement']}
          disabled={disabled}
          onChange={(statement) => onChange({ statement })}
        />
      </EditorSection>

      <EditorSection
        id="why"
        n={2}
        title={r('source.title')}
        guide={r('source.guide')}
        need={<Need required={false} done={false} />}
      >
        <TextBox
          label={r('source.title')}
          value={draft.problem}
          max={LIMITS.problem}
          rows={2}
          placeholder={r('source.placeholder')}
          error={errors['problem']}
          disabled={disabled}
          onChange={(problem) => onChange({ problem })}
        />
      </EditorSection>

      <EditorSection
        id="practice"
        n={3}
        title={r('details.title')}
        guide={r('details.guide')}
        need={<Need required done={isFilled(draft, 'dos')} />}
      >
        <ListField
          kind="dos"
          label={r('details.title')}
          placeholder={r('details.placeholder')}
          items={draft.dos}
          required
          error={errors['dos']}
          disabled={disabled}
          onChange={(dos) => onChange({ dos })}
        />
      </EditorSection>

      <EditorSection
        id="checks"
        n={4}
        title={t('checks.title')}
        guide={r('checks.guide')}
        need={<Need required={false} done={false} />}
      >
        <ListField
          kind="checks"
          label={t('checks.label')}
          placeholder={r('checks.placeholder')}
          items={draft.checks}
          error={errors['checks']}
          disabled={disabled}
          onChange={(checks) => onChange({ checks })}
        />
      </EditorSection>

      <EditorSection
        id="response"
        n={5}
        title={t('response.title')}
        guide={t('response.guide')}
        need={<Need required={false} done={false} />}
        error={errors['response']}
      >
        {ai && !disabled ? (
          <ResponseAi
            code={ai.code}
            versionNo={ai.versionNo}
            beforeRun={ai.beforeRun}
            value={draft.response}
            onInsert={(response) => onChange({ response })}
          />
        ) : null}
        <ResponseFields
          value={draft.response}
          disabled={disabled}
          onChange={(response) => onChange({ response })}
        />
      </EditorSection>
    </div>
  )
}
