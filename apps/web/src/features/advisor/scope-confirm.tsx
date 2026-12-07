'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowRight, Check, Crosshair, Sparkles, Undo2, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { codeOfProjectRef, projectRefOf } from '@/shared/lib/project-ref'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { ProjectSelect } from '@/shared/ui/project-select'
import { advisorKeys } from './queries'
import { ProposalConfidence } from './scope-confidence'
import type { DivisionOption } from './types'

type AiRequest = Schemas['AiRequestDto']

/** 범위 확인(FR-005): AI 제안과 내 선택을 나란히 두고, 바꾼 칸을 표시한다 */
export function ScopeConfirm({ request, divisions }: { request: AiRequest; divisions: DivisionOption[] }) {
  const t = useTranslations('advisor.scope')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const proposed = request.proposedScope
  const proposedProject = proposed?.projectCode
    ? projectRefOf({ division: proposed.divisionCode, code: proposed.projectCode })
    : null
  // 제안 부문은 서버가 문자열로 주므로 고를 수 있는 부문 목록에서 찾아 부문 코드로 좁힌다
  const proposedDivision = divisions.find((d) => d.code === proposed?.divisionCode)?.code
  const [division, setDivision] = useState<Schemas['DivisionCode']>(
    proposedDivision ?? divisions[0]?.code ?? 'COMMON',
  )
  const [project, setProject] = useState<string | null>(proposedProject)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: advisorKeys.request(request.id) })
  const projects = useQuery(sharedQueries.activeProjects())
  const divisionName = (code: string) => divisions.find((d) => d.code === code)?.name ?? code
  const projectName = (value: string | null) =>
    value
      ? (projects.data?.items.find((p) => projectRefOf(p) === value)?.name ?? codeOfProjectRef(value))
      : t('noProject')
  const proposedProjectLabel = proposed?.newProjectName
    ? t('newProject', { name: proposed.newProjectName })
    : projectName(proposedProject)

  const judgedProject = (choice: string) =>
    choice === 'new'
      ? t('judgment.new')
      : choice === 'none'
        ? t('noProject')
        : projectName(`${proposed?.divisionCode ?? division}/${choice}`)

  const divisionChanged = proposed !== null && division !== proposed.divisionCode
  const projectChanged = proposed !== null && project !== proposedProject
  const changed = divisionChanged || projectChanged

  async function confirm() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/advisor/requests/{id}/scope', {
          params: { path: { id: request.id } },
          body: {
            divisionCode: division,
            ...(project ? { projectCode: project } : {}),
          },
        }),
      )
      setState('success')
      await refresh()
      setState('idle')
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <section
      aria-labelledby="scope-title"
      className="m-rise flex flex-col gap-6 rounded-2xl bg-surface p-5 shadow-card sm:p-6"
    >
      <header className="flex items-start gap-4">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-2xl bg-st-needs/10 text-st-needs"
        >
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-black tracking-wider text-st-needs">{t('eyebrow')}</p>
          <h2 id="scope-title" className="mt-0.5 text-lg font-black text-brand sm:text-xl">
            {t('title')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{t('lead')}</p>
        </div>
      </header>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-stretch">
        <div className="flex flex-col gap-4 rounded-xl bg-primary/[0.06] p-4">
          <p className="flex items-center gap-2 text-xs font-black text-brand">
            <Sparkles aria-hidden className="size-4 text-link" />
            {t('ai')}
          </p>
          {proposed ? (
            <>
              <dl className="flex flex-col gap-3">
                <Row label={t('division')}>{divisionName(proposed.divisionCode)}</Row>
                <Row label={t('project')}>
                  {proposedProjectLabel}
                  {proposed.newProjectName ? (
                    <span className="mt-0.5 block text-xs font-medium text-muted">{t('newProjectHint')}</span>
                  ) : null}
                </Row>
              </dl>
              <div className="flex flex-col gap-1 rounded-lg bg-background/80 p-3">
                <p className="text-[11px] font-bold text-muted">{t('reason')}</p>
                <p className="text-sm leading-relaxed text-foreground">{proposed.reason}</p>
              </div>
              {proposed.judgment ? (
                <ProposalConfidence
                  judgment={proposed.judgment}
                  divisionName={divisionName}
                  projectLabel={judgedProject}
                />
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted">{t('noProposal')}</p>
          )}
        </div>

        <div aria-hidden className="hidden place-items-center md:grid">
          <span className="grid size-9 place-items-center rounded-full bg-background text-muted shadow-card">
            <ArrowRight className="size-4" />
          </span>
        </div>

        <div className="flex flex-col gap-4 rounded-xl bg-background p-4 shadow-[inset_0_0_0_1px_var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-black text-brand">
              <UserRound aria-hidden className="size-4 text-link" />
              {t('mine')}
            </p>
            {proposed && changed ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 rounded-full px-2.5 text-xs"
                onClick={() => {
                  if (proposedDivision) setDivision(proposedDivision)
                  setProject(proposedProject)
                }}
              >
                <Undo2 aria-hidden className="size-3.5" />
                {t('reset')}
              </Button>
            ) : null}
          </div>
          <Field
            changed={divisionChanged}
            show={proposed !== null}
            was={proposed ? divisionName(proposed.divisionCode) : ''}
          >
            <SpringDropdown
              label={t('division')}
              placeholder={t('division')}
              value={division}
              options={divisions.map((d) => ({ value: d.code, label: d.name }))}
              onChange={(value) => {
                setDivision(value)
                setProject(null)
              }}
            />
          </Field>
          <Field changed={projectChanged} show={proposed !== null} was={proposedProjectLabel}>
            <ProjectSelect divisions={[division]} value={project} onChange={setProject} />
          </Field>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-col gap-3 rounded-xl bg-background p-3 sm:flex-row sm:items-center sm:justify-between sm:pl-4">
        <p className="flex min-w-0 items-center gap-2 text-sm text-foreground">
          <Crosshair aria-hidden className="size-4 shrink-0 text-link" />
          <span className="min-w-0">
            {t('summary', { division: divisionName(division), project: projectName(project) })}
          </span>
        </p>
        <div className="flex shrink-0 justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            className="rounded-full"
            onClick={() =>
              void unwrap(
                api.POST('/api/v1/advisor/requests/{id}/cancel', { params: { path: { id: request.id } } }),
              )
                .then(refresh)
                .catch((cause: unknown) => setError(problem(cause)))
            }
          >
            {t('cancel')}
          </Button>
          <div className="w-44">
            <LoadingButton
              type="button"
              state={state}
              successLabel={t('started')}
              onClick={() => void confirm()}
            >
              {t('confirm')}
            </LoadingButton>
          </div>
        </div>
      </div>
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] font-bold text-muted">{label}</dt>
      <dd className="text-base font-black text-foreground">{children}</dd>
    </div>
  )
}

/** 내 선택 칸: 제안과 다르면 옅은 호박색으로 감싸고 "제안에서 바꿈"을 붙인다 */
function Field({
  changed,
  show,
  was,
  children,
}: {
  changed: boolean
  show: boolean
  was: string
  children: ReactNode
}) {
  const t = useTranslations('advisor.scope')
  return (
    <div
      className={cn(
        '-mx-2 flex flex-col gap-1.5 rounded-xl px-2 py-2 transition-colors duration-300 motion-reduce:transition-none',
        changed && 'bg-st-needs/[0.08]',
      )}
    >
      {children}
      {show ? (
        <p
          key={String(changed)}
          className={cn(
            'm-rise inline-flex items-center gap-1.5 self-start text-[11px] font-bold',
            changed ? 'text-st-needs' : 'text-st-accepted',
          )}
        >
          {changed ? (
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
          ) : (
            <Check aria-hidden className="size-3" strokeWidth={3} />
          )}
          {changed ? t('changed', { was }) : t('same')}
        </p>
      ) : null}
    </div>
  )
}
