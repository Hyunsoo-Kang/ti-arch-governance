'use client'

import type { Schemas } from '@tig/api-client'
import { Check, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type SyntheticEvent, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import type { DivisionOption, TemplateOption } from './campaigns/template-options'

type Campaign = Schemas['CampaignDto']

const MAX_NAME = 60

/**
 * 회차 만들기·고치기(T028, FR-001). 만들기: 이름·마감일·평가표·대상 부문 → 상세로 이동해 대상을 배정한다.
 * 고치기: 준비 중이면 전부, 진행 중이면 이름·마감일만(서버 규칙과 같다).
 */
export function CampaignForm({
  open,
  onOpenChange,
  templates,
  divisions,
  campaign,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  templates: TemplateOption[]
  /** 고를 수 있는 대상 부문(관리자는 전부, 아키텍트는 자기 부문) */
  divisions: DivisionOption[]
  /** 있으면 고치기 */
  campaign?: Campaign
  onSaved?: (campaign: Campaign) => void
}) {
  const t = useTranslations('compliance.campaigns.form')
  const problem = useProblemMessage()
  const router = useRouter()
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
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)

  const nameError = touched && !name.trim() ? t('required') : undefined
  const dueError = touched && !dueOn ? t('required') : undefined
  const templateError = touched && draftOnly && !templateId ? t('required') : undefined
  const divisionError = touched && draftOnly && codes.length === 0 ? t('pickDivision') : undefined
  const valid = name.trim() && dueOn && (!draftOnly || (templateId && codes.length > 0))
  // 고치기에서 고를 수 없는 부문이 이미 들어 있으면(관리자가 만든 회차 등) 그대로 보여 준다
  const divisionChoices = [
    ...divisions,
    ...(campaign?.divisionCodes ?? [])
      .filter((code) => !divisions.some((d) => d.code === code))
      .map((code) => ({ code, name: code })),
  ]

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    setTouched(true)
    if (!valid) return
    setState('loading')
    setError(null)
    try {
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
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onOpenChange(false)
        onSaved?.(saved)
        if (!editing) router.push(`/compliance/campaigns/${saved.id}`)
      }, 600)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">
                {editing ? t('editTitle') : t('createTitle')}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {editing && !draftOnly ? t('editLead') : t('createLead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
            <Field label={t('name')} error={nameError}>
              {(props) => (
                <Input
                  {...props}
                  autoFocus
                  maxLength={MAX_NAME}
                  placeholder={t('namePlaceholder')}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              )}
            </Field>
            <Field label={t('dueOn')} error={dueError}>
              {(props) => (
                <Input
                  {...props}
                  type="date"
                  value={dueOn}
                  onChange={(event) => setDueOn(event.target.value)}
                  className="font-mono"
                />
              )}
            </Field>
            {draftOnly ? (
              <>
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
                <fieldset className="flex flex-col gap-2">
                  <legend className="text-sm font-bold text-foreground">{t('divisions')}</legend>
                  <p className="-mt-0.5 text-xs text-muted">{t('divisionsHint')}</p>
                  <div className="flex flex-wrap gap-1.5">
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
                            'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-60',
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
              </>
            ) : null}
            {error ? <Alert tone="error">{error}</Alert> : null}
            <div className="flex justify-end gap-2 pt-1">
              <Dialog.Close asChild>
                <Button type="button" variant="outline" className="rounded-full">
                  {t('cancel')}
                </Button>
              </Dialog.Close>
              <div className="w-36">
                <LoadingButton
                  type="submit"
                  state={state}
                  successLabel={editing ? t('saved') : t('created')}
                  disabled={state !== 'idle' || (!editing && templates.length === 0)}
                >
                  {editing ? t('save') : t('create')}
                </LoadingButton>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
