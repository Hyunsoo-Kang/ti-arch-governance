'use client'

import { useTranslations } from 'next-intl'
import { IMPACT_ICONS, IMPACT_KEYS } from '../body/body-model'
import { type ActionableDraft, isFilled, LIMITS, type RequiredKey } from './actionable-draft'
import { EditorSection, Need, TextBox } from './field-parts'
import { ListField } from './list-field'

export function ActionableFields({
  draft,
  onChange,
  errors,
  disabled,
}: {
  draft: ActionableDraft
  onChange: (patch: Partial<ActionableDraft>) => void
  errors: Record<string, string>
  disabled: boolean
}) {
  const t = useTranslations('principles.editor.v2.sections')
  const need = (key: RequiredKey) => <Need required done={isFilled(draft, key)} />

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
    </div>
  )
}
