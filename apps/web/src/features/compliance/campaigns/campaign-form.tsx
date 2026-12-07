'use client'

import { useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Building2, Check, ClipboardList, Flag } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type SyntheticEvent, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { kstToday } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { useSubmit } from '@/shared/lib/use-submit'
import { Button } from '@/shared/ui/button'
import { DatePicker } from '@/shared/ui/date-picker/date-picker'
import { formatDay, spanDays } from '@/shared/ui/date-picker/day'
import { Alert, Field, Input } from '@/shared/ui/field'
import { FormPage, FormPreview, FormSection } from '@/shared/ui/form-page'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { complianceKeys, complianceQueries } from '../queries'
import type { DivisionOption, TemplateOption } from './template-options'

type Campaign = Schemas['CampaignDto']

const MAX_NAME = 60
const SAVED_FLASH_MS = 600

/** 회차 등록·고치기 화면(039). 고치기: 준비 중이면 전부, 진행 중이면 이름·마감일만(서버 규칙과 같다) */
export function CampaignForm({
  templates,
  divisions,
  campaign,
}: {
  templates: TemplateOption[]
  /** 관리자는 전부, 아키텍트는 자기 부문 */
  divisions: DivisionOption[]
  campaign?: Campaign
}) {
  const t = useTranslations('compliance.campaigns.form')
  const router = useRouter()
  const queryClient = useQueryClient()
  const editing = campaign !== undefined
  const draftOnly = !editing || campaign.status === 'draft'
  const [name, setName] = useState(campaign?.name ?? '')
  const [dueOn, setDueOn] = useState(campaign?.dueOn.slice(0, 10) ?? '')
  const [templateId, setTemplateId] = useState<string | undefined>(
    campaign?.template.id ?? (templates.length === 1 ? templates[0]?.id : undefined),
  )
  const [codes, setCodes] = useState<string[]>(
    campaign?.divisionCodes ?? (divisions.length === 1 && divisions[0] ? [divisions[0].code] : []),
  )
  const [touched, setTouched] = useState(false)
  const submit = useSubmit()

  const nameError = touched && !name.trim() ? t('required') : undefined
  const dueError = touched && !dueOn ? t('required') : undefined
  const templateError = touched && draftOnly && !templateId ? t('required') : undefined
  const divisionError = touched && draftOnly && codes.length === 0 ? t('pickDivision') : undefined
  const valid = name.trim() && dueOn && (!draftOnly || (templateId && codes.length > 0))
  // 고를 수 없는 부문이 이미 들어 있으면(관리자가 만든 회차 등) 그대로 보여 준다
  const divisionChoices = [
    ...divisions,
    ...(campaign?.divisionCodes ?? [])
      .filter((code) => !divisions.some((d) => d.code === code))
      .map((code) => ({ code, name: code })),
  ]
  const template = templates.find((tpl) => tpl.id === templateId)
  const daysLeft = dueOn ? spanDays(kstToday(), dueOn) : undefined
  const back = editing ? routes.compliance.campaign(campaign.id) : routes.compliance.campaigns()

  async function save(event: SyntheticEvent) {
    event.preventDefault()
    setTouched(true)
    if (!valid) return
    await submit.run(async () => {
      const body = {
        name: name.trim(),
        dueOn,
        ...(draftOnly && templateId ? { templateId, divisionCodes: codes } : {}),
      }
      const saved = editing
        ? await unwrap(
            api.PATCH('/api/v1/compliance/campaigns/{id}', { params: { path: { id: campaign.id } }, body }),
          )
        : await unwrap(api.POST('/api/v1/compliance/campaigns', { body }))
      queryClient.setQueryData(complianceQueries.campaign(saved.id).queryKey, saved)
      void queryClient.invalidateQueries({ queryKey: complianceKeys.campaigns() })
      window.setTimeout(() => {
        router.push(routes.compliance.campaign(saved.id))
        router.refresh()
      }, SAVED_FLASH_MS)
    })
  }

  const actions = (
    <>
      <Button asChild variant="outline" className="rounded-full">
        <Link href={back}>{t('cancel')}</Link>
      </Button>
      <div className="min-w-36 flex-1 lg:flex-none">
        <LoadingButton
          type="submit"
          state={submit.state}
          successLabel={editing ? t('saved') : t('created')}
          disabled={submit.state !== 'idle' || (!editing && templates.length === 0)}
        >
          {editing ? t('save') : t('create')}
        </LoadingButton>
      </div>
    </>
  )

  return (
    <FormPage
      onSubmit={(event) => void save(event)}
      actions={actions}
      footer={submit.error ? <Alert tone="error">{submit.error}</Alert> : null}
      aside={
        <FormPreview id="campaign-summary" title={t('summary')}>
          <p className={cn('mt-3 text-lg leading-snug font-black break-keep', !name.trim() && 'text-muted')}>
            {name.trim() || t('namePreview')}
          </p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 border-t pt-4 text-xs">
            <dt className="text-muted">{t('dueOn')}</dt>
            <dd className="font-mono font-bold">
              {dueOn ? formatDay(dueOn) : t('unset')}
              {daysLeft !== undefined ? (
                <span className="ml-1.5 font-sans text-brand">{t('daysLeft', { n: daysLeft - 1 })}</span>
              ) : null}
            </dd>
            <dt className="text-muted">{t('template')}</dt>
            <dd className="font-bold">{template ? `${template.name} v${template.versionNo}` : t('unset')}</dd>
            <dt className="text-muted">{t('divisions')}</dt>
            <dd className="font-bold">
              {codes.length > 0
                ? codes.map((code) => divisionChoices.find((d) => d.code === code)?.name ?? code).join(' · ')
                : t('unset')}
            </dd>
          </dl>
          {draftOnly ? <p className="mt-4 text-[11px] leading-relaxed text-muted">{t('nextStep')}</p> : null}
        </FormPreview>
      }
    >
      <FormSection
        id="campaign-basics"
        icon={<Flag className="size-4" />}
        title={t('basics')}
        hint={editing && !draftOnly ? t('editLead') : undefined}
      >
        <Field label={t('name')} error={nameError}>
          {(props) => (
            <Input
              {...props}
              autoFocus={!editing}
              maxLength={MAX_NAME}
              placeholder={t('namePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <Field label={t('dueOn')} error={dueError}>
          {(props) => <DatePicker {...props} value={dueOn} onChange={setDueOn} min={kstToday()} />}
        </Field>
      </FormSection>

      {draftOnly ? (
        <>
          <FormSection
            id="campaign-template"
            icon={<ClipboardList className="size-4" />}
            title={t('template')}
            hint={t('templateHint')}
          >
            {templates.length === 0 ? (
              <Alert tone="error">{t('templateNone')}</Alert>
            ) : (
              <SpringDropdown
                label={t('template')}
                placeholder={t('templatePlaceholder')}
                value={templateId}
                error={templateError}
                options={templates.map((tpl) => ({
                  value: tpl.id,
                  label: `${tpl.name} v${tpl.versionNo}`,
                  adornment: (
                    <span className="ml-auto text-[11px] text-muted">
                      {t('templateMeta', { items: tpl.items, stages: tpl.stages })}
                    </span>
                  ),
                }))}
                onChange={setTemplateId}
              />
            )}
          </FormSection>

          <FormSection
            id="campaign-divisions"
            icon={<Building2 className="size-4" />}
            title={t('divisions')}
            hint={t('divisionsHint')}
          >
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">{t('divisions')}</legend>
              <div className="flex flex-wrap gap-2">
                {divisionChoices.map((d) => {
                  const on = codes.includes(d.code)
                  const fixed = !divisions.some((x) => x.code === d.code)
                  return (
                    <button
                      key={d.code}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      disabled={fixed}
                      onClick={() =>
                        setCodes((list) => (on ? list.filter((c) => c !== d.code) : [...list, d.code]))
                      }
                      className={cn(
                        'inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-60',
                        on
                          ? 'border-transparent bg-action text-white shadow-sm'
                          : 'text-muted hover:border-muted hover:text-foreground',
                      )}
                    >
                      <Check
                        aria-hidden
                        className={cn(
                          'size-3.5 transition-all duration-200',
                          on ? 'scale-100 opacity-100' : 'w-0 scale-50 opacity-0',
                        )}
                        strokeWidth={3}
                      />
                      {d.name}
                    </button>
                  )
                })}
              </div>
              {divisionError ? (
                <p role="alert" className="text-xs text-danger">
                  {divisionError}
                </p>
              ) : null}
            </fieldset>
          </FormSection>
        </>
      ) : null}
    </FormPage>
  )
}
