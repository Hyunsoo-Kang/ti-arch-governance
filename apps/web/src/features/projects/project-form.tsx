'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type SyntheticEvent, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { Button } from '@/shared/ui/button'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import { PROJECT_PHASES, type ProjectPhase } from './project-filters'

type Project = Schemas['ProjectDto']
type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'
export type ProjectDivisionOption = { code: DivisionCode; name: string }

const CODE = /^[A-Z0-9][A-Z0-9-]{1,19}$/
const NONE = '__none__'

/** 리드 아키텍트·PM 고르기(012 FR-002): 그 부문 후보에서 고르거나 지정하지 않는다 */
function MemberSelect({
  label,
  role,
  division,
  value,
  onChange,
}: {
  label: string
  role: 'lead' | 'pm'
  division: DivisionCode | undefined
  value: { id: string; name: string } | null
  onChange: (value: { id: string; name: string } | null) => void
}) {
  const t = useTranslations('projects.form')
  const candidates = useQuery({
    queryKey: ['project-member-candidates', division, role],
    enabled: division !== undefined,
    staleTime: 60_000,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/projects/member-candidates', {
          params: { query: { division: division ?? 'FIN', role } },
        }),
      ),
  })
  const options = (candidates.data ?? []).map((u) => ({
    value: u.id,
    label: u.name,
    adornment: <span className="ml-auto text-[11px] text-muted">{u.team}</span>,
  }))
  if (value && !options.some((o) => o.value === value.id))
    options.unshift({ value: value.id, label: value.name, adornment: <span /> })
  return (
    <SpringDropdown
      label={label}
      placeholder={division ? t('memberPlaceholder') : t('divisionFirst')}
      disabled={division === undefined}
      value={value?.id ?? NONE}
      maxRows={6}
      options={[{ value: NONE, label: t('memberNone') }, ...options]}
      onChange={(id) => {
        if (id === NONE) {
          onChange(null)
          return
        }
        const picked = options.find((o) => o.value === id)
        onChange(picked ? { id, name: picked.label } : null)
      }}
    />
  )
}

/** 프로젝트 등록·고치기(007 FR-030). 부문은 등록할 때만 고른다 */
export function ProjectForm({
  open,
  onOpenChange,
  divisions,
  project,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 관리할 수 있는 부문(관리자는 전부, 아키텍트는 자기 부문) */
  divisions: ProjectDivisionOption[]
  project?: Project
  onSaved?: (project: Project) => void
}) {
  const t = useTranslations('projects.form')
  const problem = useProblemMessage()
  const router = useRouter()
  const editing = project !== undefined
  const [division, setDivision] = useState<DivisionCode | undefined>(
    project?.division ?? (divisions.length === 1 ? divisions[0]?.code : undefined),
  )
  const [code, setCode] = useState(project?.code ?? '')
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [startsOn, setStartsOn] = useState(project?.startsOn ?? '')
  const [endsOn, setEndsOn] = useState(project?.endsOn ?? '')
  const [systems, setSystems] = useState(project?.systems.map((s) => ({ id: s.id, name: s.name })) ?? [])
  const [phase, setPhase] = useState<ProjectPhase>(project?.phase ?? 'planning')
  type Member = { id: string; name: string } | null
  const [lead, setLead] = useState<Member>(project?.leadArchitect ?? null)
  const [pm, setPm] = useState<Member>(project?.pm ?? null)
  const [plan, setPlan] = useState<Record<string, string>>(
    Object.fromEntries((project?.gatePlan ?? []).map((g) => [g.gateId, g.dueOn])),
  )
  const gates = useQuery({
    queryKey: ['review-gates'],
    staleTime: 60_000,
    queryFn: () => unwrap(api.GET('/api/v1/review-gates')),
  })
  const tp = useTranslations('projects.phase')
  const [touched, setTouched] = useState(false)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)

  const upper = code.trim().toUpperCase()
  const codeError = touched && !CODE.test(upper) ? t('codeRule') : undefined
  const nameError = touched && !name.trim() ? t('required') : undefined
  const divisionError = touched && !division ? t('required') : undefined
  const periodError = touched && startsOn && endsOn && endsOn < startsOn ? t('period') : undefined
  const valid = CODE.test(upper) && name.trim() && division && !(startsOn && endsOn && endsOn < startsOn)

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    setTouched(true)
    if (!valid) return
    setState('loading')
    setError(null)
    try {
      const fields = {
        code: upper,
        name: name.trim(),
        description: description.trim() || null,
        startsOn: startsOn || null,
        endsOn: endsOn || null,
        systemIds: systems.map((s) => s.id),
        phase,
        leadArchitectId: lead?.id ?? null,
        pmId: pm?.id ?? null,
        gatePlan: Object.entries(plan)
          .filter(([, dueOn]) => dueOn)
          .map(([gateId, dueOn]) => ({ gateId, dueOn })),
      }
      const saved = editing
        ? await unwrap(
            api.PATCH('/api/v1/projects/{id}', {
              params: { path: { id: project.id }, header: { 'If-Match': project.etag } },
              body: fields,
            }),
          )
        : await unwrap(api.POST('/api/v1/projects', { body: { ...fields, divisionCode: division } }))
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onOpenChange(false)
        onSaved?.(saved)
        if (!editing) router.push(`/projects/${saved.id}`)
        else router.refresh()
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
                value={division}
                error={divisionError}
                options={divisions.map((d) => ({ value: d.code, label: d.name }))}
                onChange={(next) => {
                  setDivision(next)
                  setLead(null)
                  setPm(null)
                }}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
              <Field label={t('code')} error={codeError} hint={t('codeHint')}>
                {(props) => (
                  <Input
                    {...props}
                    autoFocus={!editing}
                    maxLength={20}
                    value={code}
                    onChange={(event) => setCode(event.target.value.toUpperCase())}
                    className="font-mono uppercase"
                  />
                )}
              </Field>
              <Field label={t('name')} error={nameError}>
                {(props) => (
                  <Input
                    {...props}
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                )}
              </Field>
            </div>
            <SpringDropdown
              label={t('phase')}
              placeholder={t('phase')}
              value={phase}
              maxRows={7}
              options={PROJECT_PHASES.map((p, i) => ({
                value: p,
                label: tp(p),
                adornment: <span className="ml-auto font-mono text-[11px] text-muted">{i + 1}/7</span>,
              }))}
              onChange={setPhase}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <MemberSelect
                label={t('lead')}
                role="lead"
                division={division}
                value={lead}
                onChange={setLead}
              />
              <MemberSelect label={t('pm')} role="pm" division={division} value={pm} onChange={setPm} />
            </div>
            <label className="flex flex-col gap-1.5 text-sm font-bold">
              {t('description')}
              <textarea
                rows={3}
                maxLength={500}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="w-full resize-y rounded-xl border bg-background px-3.5 py-2.5 text-sm leading-6 font-normal focus:border-primary focus:outline-none"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('startsOn')}>
                {(props) => (
                  <Input
                    {...props}
                    type="date"
                    value={startsOn}
                    onChange={(event) => setStartsOn(event.target.value)}
                    className="font-mono"
                  />
                )}
              </Field>
              <Field label={t('endsOn')} error={periodError}>
                {(props) => (
                  <Input
                    {...props}
                    type="date"
                    value={endsOn}
                    onChange={(event) => setEndsOn(event.target.value)}
                    className="font-mono"
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-foreground">{t('systems')}</span>
              <p className="-mt-0.5 text-xs text-muted">{t('systemsHint')}</p>
              <SystemCombobox value={systems} onChange={setSystems} divisions={divisions} max={50} />
            </div>
            {(gates.data ?? []).some((g) => g.active) ? (
              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-bold text-foreground">{t('gatePlan')}</legend>
                <p className="-mt-0.5 text-xs text-muted">{t('gatePlanHint')}</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(gates.data ?? [])
                    .filter((g) => g.active || plan[g.id])
                    .map((g) => (
                      <Field key={g.id} label={g.name}>
                        {(props) => (
                          <Input
                            {...props}
                            type="date"
                            value={plan[g.id] ?? ''}
                            onChange={(event) => setPlan((p) => ({ ...p, [g.id]: event.target.value }))}
                            className="font-mono"
                          />
                        )}
                      </Field>
                    ))}
                </div>
              </fieldset>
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
