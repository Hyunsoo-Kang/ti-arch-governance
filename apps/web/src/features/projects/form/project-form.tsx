'use client'

import type { Schemas } from '@tig/api-client'
import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type SyntheticEvent, useState } from 'react'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import { PROJECT_PHASES } from '../project-filters'
import { MAX_LENGTH, MAX_SYSTEMS, SAVED_FLASH_MS } from '../project-limits'
import { useSaveProject } from '../queries'
import { GatePlanFields } from './gate-plan-fields'
import { MemberSelect } from './member-select'
import { draftErrors, draftFields, draftFrom, type ProjectDraft } from './project-draft'

export type ProjectDivisionOption = { code: Schemas['DivisionCode']; name: string }

/** 프로젝트 등록·고치기(007 FR-030). 부문은 등록할 때만 고른다 */
export function ProjectForm({
  open,
  onOpenChange,
  divisions,
  project,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 관리할 수 있는 부문(관리자는 전부, 아키텍트는 자기 부문) */
  divisions: ProjectDivisionOption[]
  project?: Schemas['ProjectDto']
}) {
  const t = useTranslations('projects.form')
  const tp = useTranslations('projects.phase')
  const problem = useProblemMessage()
  const router = useRouter()
  const editing = project !== undefined
  const [draft, setDraft] = useState(() => draftFrom(project, divisions))
  const set = (patch: Partial<ProjectDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const [touched, setTouched] = useState(false)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const save = useSaveProject(project)

  const errors = draftErrors(draft)
  const shown = touched ? errors : {}

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    setTouched(true)
    if (Object.keys(errors).length > 0 || !draft.division) return
    setState('loading')
    setError(null)
    try {
      const saved = await save.mutateAsync({ fields: draftFields(draft), divisionCode: draft.division })
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onOpenChange(false)
        if (!editing) router.push(routes.projects.detail(saved.id))
        else router.refresh()
      }, SAVED_FLASH_MS)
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
                {t('lead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
            {editing ? null : (
              <SpringDropdown
                label={t('division')}
                placeholder={t('divisionPlaceholder')}
                value={draft.division}
                error={shown.division && t(shown.division)}
                options={divisions.map((d) => ({ value: d.code, label: d.name }))}
                onChange={(division) => set({ division, lead: null, pm: null })}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
              <Field label={t('code')} error={shown.code && t(shown.code)} hint={t('codeHint')}>
                {(props) => (
                  <Input
                    {...props}
                    autoFocus={!editing}
                    maxLength={MAX_LENGTH.code}
                    value={draft.code}
                    onChange={(event) => set({ code: event.target.value.toUpperCase() })}
                    className="font-mono uppercase"
                  />
                )}
              </Field>
              <Field label={t('name')} error={shown.name && t(shown.name)}>
                {(props) => (
                  <Input
                    {...props}
                    maxLength={MAX_LENGTH.name}
                    value={draft.name}
                    onChange={(event) => set({ name: event.target.value })}
                  />
                )}
              </Field>
            </div>
            <SpringDropdown
              label={t('phase')}
              placeholder={t('phase')}
              value={draft.phase}
              maxRows={PROJECT_PHASES.length}
              options={PROJECT_PHASES.map((p, i) => ({
                value: p,
                label: tp(p),
                adornment: (
                  <span className="ml-auto font-mono text-[11px] text-muted">
                    {i + 1}/{PROJECT_PHASES.length}
                  </span>
                ),
              }))}
              onChange={(phase) => set({ phase })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <MemberSelect
                label={t('lead')}
                role="lead"
                division={draft.division}
                value={draft.lead}
                onChange={(lead) => set({ lead })}
              />
              <MemberSelect
                label={t('pm')}
                role="pm"
                division={draft.division}
                value={draft.pm}
                onChange={(pm) => set({ pm })}
              />
            </div>
            <label className="flex flex-col gap-1.5 text-sm font-bold">
              {t('description')}
              <textarea
                rows={3}
                maxLength={MAX_LENGTH.description}
                value={draft.description}
                onChange={(event) => set({ description: event.target.value })}
                className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 font-normal focus:border-primary focus:outline-none"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('startsOn')}>
                {(props) => (
                  <Input
                    {...props}
                    type="date"
                    value={draft.startsOn}
                    onChange={(event) => set({ startsOn: event.target.value })}
                    className="font-mono"
                  />
                )}
              </Field>
              <Field label={t('endsOn')} error={shown.endsOn && t(shown.endsOn)}>
                {(props) => (
                  <Input
                    {...props}
                    type="date"
                    value={draft.endsOn}
                    onChange={(event) => set({ endsOn: event.target.value })}
                    className="font-mono"
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-foreground">{t('systems')}</span>
              <p className="-mt-0.5 text-xs text-muted">{t('systemsHint')}</p>
              <SystemCombobox
                value={draft.systems}
                onChange={(systems) => set({ systems })}
                divisions={divisions}
                max={MAX_SYSTEMS}
              />
            </div>
            <GatePlanFields
              plan={draft.plan}
              onChange={(gateId, dueOn) => setDraft((d) => ({ ...d, plan: { ...d.plan, [gateId]: dueOn } }))}
            />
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
                  disabled={state !== 'idle'}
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
