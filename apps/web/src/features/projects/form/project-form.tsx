'use client'

import type { Schemas } from '@tig/api-client'
import { CalendarClock, FolderKanban, Network, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { type ReactNode, type SyntheticEvent, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { useSubmit } from '@/shared/lib/use-submit'
import { Button } from '@/shared/ui/button'
import { DateRangePicker } from '@/shared/ui/date-picker/date-picker'
import { formatDay } from '@/shared/ui/date-picker/day'
import { Alert, Field, Input } from '@/shared/ui/field'
import { LoadingButton } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import { PROJECT_PHASES } from '../project-filters'
import { MAX_LENGTH, MAX_SYSTEMS, SAVED_FLASH_MS } from '../project-limits'
import { useSaveProject } from '../queries'
import { GatePlanFields } from './gate-plan-fields'
import { MemberSelect } from './member-select'
import { draftErrors, draftFields, draftFrom, type ProjectDraft } from './project-draft'

export type ProjectDivisionOption = { code: Schemas['DivisionCode']; name: string }

/** 입력 묶음 하나(기본 정보·담당·일정·시스템) */
function Section({
  id,
  icon,
  title,
  hint,
  children,
}: {
  id: string
  icon: ReactNode
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-surface p-5 sm:p-6">
      <header className="mb-5 flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-brand"
        >
          {icon}
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 id={id} className="text-base font-black text-brand">
            {title}
          </h2>
          {hint ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</p> : null}
        </div>
      </header>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  )
}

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
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="flex min-w-0 flex-col gap-5">
        <Section id="project-basics" icon={<FolderKanban className="size-4" />} title={t('basics')}>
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
              onChange={(division) => set({ division, lead: null, pm: null })}
            />
          )}
          <div className="grid items-start gap-5 sm:grid-cols-[11rem_minmax(0,1fr)]">
            <Field label={t('code')} error={shown.code && t(shown.code)} hint={t('codeHint')}>
              {(props) => (
                <Input
                  {...props}
                  autoFocus={!editing}
                  autoCapitalize="characters"
                  autoComplete="off"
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
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            {t('description')}
            <textarea
              rows={4}
              maxLength={MAX_LENGTH.description}
              value={draft.description}
              onChange={(event) => set({ description: event.target.value })}
              className="w-full resize-y rounded-lg border bg-background px-4 py-3 text-[15px] leading-6 font-normal transition-colors hover:border-muted focus:border-primary focus:ring-3 focus:ring-primary/15 focus:outline-none"
            />
            <span className="self-end font-mono text-[11px] font-normal text-muted tabular-nums">
              {draft.description.length}/{MAX_LENGTH.description}
            </span>
          </label>
        </Section>

        <Section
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
        </Section>

        <Section id="project-schedule" icon={<CalendarClock className="size-4" />} title={t('schedule')}>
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
        </Section>

        <Section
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
        </Section>

        {submission.error ? <Alert tone="error">{submission.error}</Alert> : null}

        {/* 좁은 화면: 저장 단추를 아래에 붙여 둔다. 오른쪽은 AI 메뉴 단추(떠 있는 원) 자리로 비운다 */}
        <div className="sticky bottom-0 z-20 -mx-4 flex gap-2 border-t bg-surface/95 px-4 py-3 pr-20 backdrop-blur sm:-mx-6 sm:pl-6 lg:hidden">
          {actions}
        </div>
      </div>

      <aside className="hidden flex-col gap-4 lg:sticky lg:top-20 lg:flex">
        <section aria-labelledby="project-summary" className="rounded-2xl border bg-surface p-5">
          <h2 id="project-summary" className="text-sm font-black text-brand">
            {t('summary')}
          </h2>
          <p className="mt-3 font-mono text-xs font-bold text-muted">
            {divisionName ?? t('divisionPlaceholder')} / {draft.code || 'CODE'}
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
        </section>
        <div className="flex items-center justify-end gap-2">{actions}</div>
      </aside>
    </form>
  )
}
