'use client'

import type { Schemas } from '@tig/api-client'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock, FolderKanban, Network, Users, WandSparkles } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type SyntheticEvent, useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { useSubmit } from '@/shared/lib/use-submit'
import { Button } from '@/shared/ui/button'
import { DateRangePicker } from '@/shared/ui/date-picker/date-picker'
import { formatDay } from '@/shared/ui/date-picker/day'
import { Alert, Field, Input, inputShellClass, InputShellInput, Textarea } from '@/shared/ui/field'
import { FormPage, FormPreview, FormSection } from '@/shared/ui/form-page'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import { PROJECT_PHASES } from '../project-filters'
import { MAX_LENGTH, MAX_SYSTEMS, SAVED_FLASH_MS } from '../project-limits'
import { nextProjectCodeQuery, useSaveProject } from '../queries'
import { GatePlanFields } from './gate-plan-fields'
import { ClientSelect } from '@/shared/clients/client-select'
import { MemberSelect } from './member-select'
import { draftErrors, draftFields, draftFrom, type ProjectDraft } from './project-draft'

export type ProjectDivisionOption = { code: Schemas['DivisionCode']; name: string }

/** 프로젝트 등록·고치기 화면(007 FR-030, 038). 부문은 등록할 때만 고른다 */
export function ProjectForm({
  divisions,
  project,
}: {
  /** 관리할 수 있는 부문(관리자는 전부, 아키텍트는 자기 부문) */
  divisions: ProjectDivisionOption[]
  project?: Schemas['ProjectDto']
}) {
  const t = useTranslations('projects.form')
  const tp = useTranslations('projects.phase')
  const router = useRouter()
  const editing = project !== undefined
  const [draft, setDraft] = useState(() => draftFrom(project, divisions))
  const set = (patch: Partial<ProjectDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const [touched, setTouched] = useState(false)
  const submission = useSubmit()
  const save = useSaveProject(project)
  const queryClient = useQueryClient()
  /** 마지막으로 자동으로 채운 코드. 칸이 이것 그대로면(손대지 않았으면) 부문을 바꿀 때 새 코드로 바꾼다 */
  const autoCode = useRef<string | null>(null)
  const [codeLoading, setCodeLoading] = useState(false)

  const fillCode = useCallback(
    async (division: Schemas['DivisionCode'], force = false) => {
      setCodeLoading(true)
      try {
        const code = await queryClient.query(nextProjectCodeQuery(division))
        setDraft((d) => {
          if (!force && d.code !== '' && d.code !== autoCode.current) return d
          autoCode.current = code
          return { ...d, code }
        })
      } catch {
        // 못 받아 오면 손으로 쓰면 된다 — 화면을 막지 않는다
      } finally {
        setCodeLoading(false)
      }
    },
    [queryClient],
  )

  // 부문이 하나뿐이라 미리 골라져 있으면 처음부터 채워 둔다
  const initialDivision = useRef(editing ? undefined : draft.division)
  useEffect(() => {
    if (initialDivision.current) void fillCode(initialDivision.current)
  }, [fillCode])

  const errors = draftErrors(draft)
  const shown = touched ? errors : {}
  const back = editing ? routes.projects.detail(project.id) : routes.projects.list()
  const divisionName = divisions.find((d) => d.code === draft.division)?.name ?? project?.divisionName
  const phaseIndex = PROJECT_PHASES.indexOf(draft.phase)

  async function submit(event: SyntheticEvent) {
    event.preventDefault()
    setTouched(true)
    if (Object.keys(errors).length > 0 || !draft.division) return
    const division = draft.division
    await submission.run(async () => {
      const saved = await save.mutateAsync({ fields: draftFields(draft), divisionCode: division })
      window.setTimeout(() => {
        router.push(routes.projects.detail(saved.id))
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
          state={submission.state}
          successLabel={editing ? t('saved') : t('created')}
          disabled={submission.state !== 'idle'}
        >
          {editing ? t('save') : t('create')}
        </LoadingButton>
      </div>
    </>
  )

  return (
    <FormPage
      onSubmit={(event) => void submit(event)}
      actions={actions}
      footer={submission.error ? <Alert tone="error">{submission.error}</Alert> : null}
      aside={
        <FormPreview id="project-summary" title={t('summary')}>
          <p className="mt-3 font-mono text-xs font-bold text-muted">
            {divisionName ?? t('divisionPlaceholder')}
            {draft.client ? ` / ${draft.client.name}` : ''} / {draft.code || 'CODE'}
          </p>
          <p className={cn('mt-1 text-lg leading-snug font-black break-keep', !draft.name && 'text-muted')}>
            {draft.name || t('namePlaceholder')}
          </p>
          <ol aria-label={t('phase')} className="mt-4 flex gap-1">
            {PROJECT_PHASES.map((p, i) => (
              <li
                key={p}
                title={tp(p)}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors duration-300',
                  i <= phaseIndex ? 'bg-primary' : 'bg-surface-2',
                )}
              />
            ))}
          </ol>
          <p className="mt-1.5 text-xs font-bold text-brand">
            {phaseIndex + 1}/{PROJECT_PHASES.length} {tp(draft.phase)}
          </p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 border-t pt-4 text-xs">
            <dt className="text-muted">{t('lead')}</dt>
            <dd className="truncate font-bold">{draft.lead?.name ?? t('memberNone')}</dd>
            <dt className="text-muted">{t('pm')}</dt>
            <dd className="truncate font-bold">{draft.pm?.name ?? t('memberNone')}</dd>
            <dt className="text-muted">{t('period')}</dt>
            <dd className="font-mono font-bold">
              {draft.startsOn || draft.endsOn
                ? `${draft.startsOn ? formatDay(draft.startsOn) : '…'} ~ ${draft.endsOn ? formatDay(draft.endsOn) : '…'}`
                : t('periodNone')}
            </dd>
            <dt className="text-muted">{t('systems')}</dt>
            <dd className="font-bold">{t('systemCount', { n: draft.systems.length })}</dd>
          </dl>
        </FormPreview>
      }
    >
      <FormSection id="project-basics" icon={<FolderKanban className="size-4" />} title={t('basics')}>
        {editing ? (
          <div className="grid gap-1.5">
            <span className="text-sm font-bold text-foreground">{t('division')}</span>
            <p className="text-sm text-muted">
              {divisionName} · {t('divisionFixed')}
            </p>
          </div>
        ) : (
          <SpringDropdown
            label={t('division')}
            placeholder={t('divisionPlaceholder')}
            value={draft.division}
            error={shown.division && t(shown.division)}
            options={divisions.map((d) => ({ value: d.code, label: d.name }))}
            onChange={(division) => {
              set({ division, client: null, lead: null, pm: null })
              void fillCode(division)
            }}
          />
        )}
        <ClientSelect
          division={draft.division}
          value={draft.client}
          onChange={(client) => set({ client })}
          canCreate
        />
        <div className="grid items-start gap-5 sm:grid-cols-[14rem_minmax(0,1fr)]">
          <Field
            label={t('code')}
            error={shown.code && t(shown.code)}
            hint={editing ? t('codeHint') : t('codeAutoHint')}
          >
            {(props) => (
              <div className={inputShellClass}>
                <InputShellInput
                  {...props}
                  autoCapitalize="characters"
                  autoComplete="off"
                  maxLength={MAX_LENGTH.code}
                  value={draft.code}
                  placeholder={editing ? undefined : t('codePlaceholder')}
                  onChange={(event) => set({ code: event.target.value.toUpperCase() })}
                  className="font-mono uppercase placeholder:normal-case"
                />
                {editing ? null : (
                  <button
                    type="button"
                    disabled={!draft.division || codeLoading}
                    aria-label={t('codeAuto')}
                    title={t('codeAuto')}
                    onClick={() => draft.division && void fillCode(draft.division, true)}
                    className="grid size-8 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-brand disabled:opacity-40"
                  >
                    <WandSparkles aria-hidden className={cn('size-4', codeLoading && 'animate-pulse')} />
                  </button>
                )}
              </div>
            )}
          </Field>
          <Field label={t('name')} error={shown.name && t(shown.name)}>
            {(props) => (
              <Input
                {...props}
                autoFocus={!editing}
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
        <Field label={t('description')}>
          {(props) => (
            <>
              <Textarea
                {...props}
                rows={4}
                maxLength={MAX_LENGTH.description}
                value={draft.description}
                onChange={(event) => set({ description: event.target.value })}
              />
              <span className="justify-self-end font-mono text-[11px] text-muted tabular-nums">
                {draft.description.length}/{MAX_LENGTH.description}
              </span>
            </>
          )}
        </Field>
      </FormSection>

      <FormSection
        id="project-people"
        icon={<Users className="size-4" />}
        title={t('people')}
        hint={t('peopleHint')}
      >
        <div className="grid gap-5 sm:grid-cols-2">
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
      </FormSection>

      <FormSection id="project-schedule" icon={<CalendarClock className="size-4" />} title={t('schedule')}>
        <Field label={t('period')} error={shown.endsOn && t(shown.endsOn)} hint={t('periodHint')}>
          {(props) => (
            <DateRangePicker
              {...props}
              value={{ start: draft.startsOn, end: draft.endsOn }}
              onChange={({ start, end }) => set({ startsOn: start, endsOn: end })}
            />
          )}
        </Field>
        <GatePlanFields
          plan={draft.plan}
          startsOn={draft.startsOn}
          onChange={(gateId, dueOn) => setDraft((d) => ({ ...d, plan: { ...d.plan, [gateId]: dueOn } }))}
        />
      </FormSection>

      <FormSection
        id="project-systems"
        icon={<Network className="size-4" />}
        title={t('systems')}
        hint={t('systemsHint')}
      >
        <SystemCombobox
          value={draft.systems}
          onChange={(systems) => set({ systems })}
          divisions={divisions}
          max={MAX_SYSTEMS}
        />
      </FormSection>
    </FormPage>
  )
}
