'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { CircleAlert, ListTree, RefreshCw, ShieldOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { ProjectSelect } from '@/shared/ui/project-select'
import { AdrDraftDialog } from './adr-draft-dialog'
import { ClaimItem } from './claim-item'
import { Feedback } from './feedback'
import { ResearchOrbit } from './research-orbit'
import { TraceView } from './trace-view'
import { VerifiedDial } from './verified-dial'

type AiRequest = Schemas['AiRequestDto']
type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'
const RUNNING = new Set(['queued', 'scoping', 'researching', 'verifying'])
const STEPS = ['scoping', 'researching', 'verifying', 'completed'] as const
const SECTIONS = ['principles', 'technologies', 'decisions', 'similar', 'risks'] as const

/** 요청 화면(FR-027): 2초 폴링, 진행 단계, 범위 확인, 결과·실패 */
export function RequestView({
  initial,
  divisions,
}: {
  initial: AiRequest
  divisions: { code: string; name: string }[]
}) {
  const t = useTranslations('advisor.request')
  const request = useQuery({
    queryKey: ['advisor-request', initial.id],
    initialData: initial,
    refetchInterval: (q) => (RUNNING.has(q.state.data?.status ?? '') ? 2000 : false),
    queryFn: () => unwrap(api.GET('/api/v1/advisor/requests/{id}', { params: { path: { id: initial.id } } })),
  })
  const r = request.data
  const running = RUNNING.has(r.status)
  return (
    <div className="flex flex-col gap-8 px-4 pb-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Steps status={r.status} />
        <ScopeLine request={r} divisions={divisions} />
      </div>
      <p className="sr-only" aria-live="polite">
        {t(`status.${r.status}`)}
      </p>
      {running ? (
        <section className="flex flex-col items-center gap-6 rounded-2xl border bg-surface p-8 sm:flex-row">
          <ResearchOrbit examined={r.progress.examined} active />
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-black text-brand">{t(`status.${r.status}`)}</h2>
            <p className="text-sm text-muted">{t('runningLead')}</p>
            <p className="font-mono text-sm text-foreground tabular-nums">
              {t('progress', { calls: r.progress.toolCalls, examined: r.progress.examined })}
            </p>
            {r.progress.lastTool ? (
              <p className="text-xs text-muted">
                {t('lastTool', { tool: t(`tools.${r.progress.lastTool}`) })}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}
      {r.status === 'awaiting_scope' ? <ScopeConfirm request={r} divisions={divisions} /> : null}
      {r.status === 'failed' ? <Failed request={r} /> : null}
      {r.status === 'canceled' ? <Alert tone="info">{t('canceled')}</Alert> : null}
      {r.status === 'completed' && r.advice ? <AdviceView request={r} advice={r.advice} /> : null}
      <Requirement request={r} />
    </div>
  )
}

function ScopeLine({
  request,
  divisions,
}: {
  request: AiRequest
  divisions: { code: string; name: string }[]
}) {
  const t = useTranslations('advisor.request')
  const parts = [
    request.division ? (divisions.find((d) => d.code === request.division)?.name ?? request.division) : null,
    request.project?.name ?? null,
    request.system?.name ?? null,
  ].filter((p): p is string => Boolean(p))
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
      {parts.length === 0 ? (
        <span className="text-muted">{t('noScope')}</span>
      ) : (
        parts.map((p) => (
          <span key={p} className="rounded-full bg-surface-2 px-2.5 py-1 text-foreground">
            {p}
          </span>
        ))
      )}
    </p>
  )
}

function Steps({ status }: { status: string }) {
  const t = useTranslations('advisor.request.steps')
  const at = status === 'awaiting_scope' ? 0 : STEPS.indexOf(status as (typeof STEPS)[number])
  return (
    <ol className="flex flex-wrap items-center gap-2 text-xs font-bold">
      {STEPS.map((step, i) => {
        const done = at > i || status === 'completed'
        const current = at === i && status !== 'completed'
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex h-8 items-center gap-2 rounded-full border px-3 transition-colors duration-500',
                done
                  ? 'border-transparent bg-primary text-white'
                  : current
                    ? 'border-primary text-primary'
                    : 'text-muted',
              )}
            >
              <span className="font-mono">{i + 1}</span>
              {t(step)}
            </span>
            {i < STEPS.length - 1 ? <span aria-hidden className="h-px w-6 bg-border" /> : null}
          </li>
        )
      })}
    </ol>
  )
}

function ScopeConfirm({
  request,
  divisions,
}: {
  request: AiRequest
  divisions: { code: string; name: string }[]
}) {
  const t = useTranslations('advisor.scope')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const proposed = request.proposedScope
  const [division, setDivision] = useState<string>(proposed?.divisionCode ?? divisions[0]?.code ?? 'COMMON')
  const [project, setProject] = useState<string | null>(
    proposed?.projectCode ? `${proposed.divisionCode}/${proposed.projectCode}` : null,
  )
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const refresh = () => client.invalidateQueries({ queryKey: ['advisor-request', request.id] })

  async function confirm() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/advisor/requests/{id}/scope', {
          params: { path: { id: request.id } },
          body: { divisionCode: division as DivisionCode, ...(project ? { projectCode: project } : {}) },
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
    <section className="flex flex-col gap-5 rounded-2xl border-2 border-primary/30 bg-primary/[0.03] p-6">
      <div>
        <h2 className="text-lg font-black text-brand">{t('title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('lead')}</p>
      </div>
      {proposed ? (
        <blockquote className="rounded-xl border-l-4 border-primary bg-background px-4 py-3 text-sm leading-relaxed">
          <p className="font-bold text-foreground">
            {t('proposed', {
              division:
                divisions.find((d) => d.code === proposed.divisionCode)?.name ?? proposed.divisionCode,
            })}
            {proposed.newProjectName ? ` · ${t('newProject', { name: proposed.newProjectName })}` : ''}
          </p>
          <p className="mt-1 text-muted">{proposed.reason}</p>
        </blockquote>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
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
        <ProjectSelect divisions={[division]} value={project} onChange={setProject} />
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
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
        <div className="w-40">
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
    </section>
  )
}

function Failed({ request }: { request: AiRequest }) {
  const t = useTranslations('advisor.request')
  return (
    <section className="flex flex-col items-start gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-6">
      <h2 className="flex items-center gap-2 text-lg font-black text-danger">
        <CircleAlert aria-hidden className="size-5" />
        {t('failedTitle')}
      </h2>
      <p className="text-sm text-foreground">{t(`failure.${request.failure ?? 'provider_error'}`)}</p>
      <Regenerate id={request.id} label={t('retry')} />
    </section>
  )
}

function Regenerate({ id, label }: { id: string; label: string }) {
  const problem = useProblemMessage()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        className="shrink-0 rounded-full whitespace-nowrap"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void unwrap(api.POST('/api/v1/advisor/requests/{id}/regenerate', { params: { path: { id } } }))
            .then((created) => router.push(`/advisor/${created.id}`))
            .catch((cause: unknown) => {
              setBusy(false)
              setError(problem(cause))
            })
        }}
      >
        <RefreshCw aria-hidden className="size-4" />
        {label}
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}

function AdviceView({ request, advice }: { request: AiRequest; advice: NonNullable<AiRequest['advice']> }) {
  const t = useTranslations('advisor.result')
  const [trace, setTrace] = useState(false)
  const notes = [
    advice.noVerifiedGrounds ? t('noVerified') : null,
    advice.scopeNote,
    request.limitReached ? t('limitReached') : null,
    request.excludedByPolicy > 0 ? t('excluded', { n: request.excludedByPolicy }) : null,
    request.providerNote === 'fallback' ? t('fallback') : null,
  ].filter((n): n is string => Boolean(n))
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <article className="flex min-w-0 flex-col gap-10">
        <header className="flex flex-col gap-3">
          <p className="font-mono text-xs font-bold tracking-[0.3em] text-link">{t('eyebrow')}</p>
          <p className="text-xl leading-relaxed font-bold text-foreground">{advice.summary}</p>
          {notes.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {notes.map((n) => (
                <li key={n} className="flex items-start gap-2 text-sm text-st-waiver">
                  <ShieldOff aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {n}
                </li>
              ))}
            </ul>
          ) : null}
        </header>
        {SECTIONS.map((s, index) => {
          const claims = advice.sections[s]
          return (
            <section key={s} aria-labelledby={`section-${s}`} className="flex flex-col">
              <h2
                id={`section-${s}`}
                className="flex items-baseline gap-3 border-b pb-3 text-lg font-black text-brand"
              >
                <span className="font-mono text-sm text-link">{String(index + 1).padStart(2, '0')}</span>
                {t(`sections.${s}`)}
                <span className="font-mono text-sm font-bold text-muted tabular-nums">{claims.length}</span>
              </h2>
              {claims.length === 0 ? (
                <p className="py-5 text-sm text-muted">{t('emptySection')}</p>
              ) : (
                <ol className="divide-y">
                  {claims.map((c) => (
                    <ClaimItem
                      key={c.key}
                      claim={c}
                      attachmentName={(id) => request.attachments.find((a) => a.id === id)?.fileName ?? id}
                    />
                  ))}
                </ol>
              )}
            </section>
          )
        })}
      </article>
      <aside className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
        <div className="flex flex-col items-center gap-3 rounded-2xl border bg-surface p-5">
          <VerifiedDial verified={advice.citationVerified} total={advice.citationTotal} />
          <p className="text-center text-xs leading-relaxed text-muted">
            {t('dialNote', {
              verified: advice.citationVerified,
              total: advice.citationTotal,
              removed: advice.citationRemoved,
            })}
          </p>
        </div>
        <AdrDraftDialog requestId={request.id} advice={advice} />
        <Feedback id={request.id} rating={request.feedback} comment={request.feedbackComment} />
        <Regenerate id={request.id} label={t('regenerate')} />
        <Button
          type="button"
          variant="ghost"
          className="justify-start"
          onClick={() => setTrace((v) => !v)}
          aria-expanded={trace}
        >
          <ListTree aria-hidden className="size-4" />
          {trace ? t('hideTrace') : t('showTrace')}
        </Button>
        {trace ? <TraceView id={request.id} /> : null}
      </aside>
    </div>
  )
}

function Requirement({ request }: { request: AiRequest }) {
  const t = useTranslations('advisor.request')
  const masked = Object.values(request.redactions).reduce((a, b) => a + b, 0)
  return (
    <div className="flex flex-col gap-3">
      {request.attachments.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-muted">{t('files')}</span>
          <ul className="flex flex-wrap gap-2">
            {request.attachments.map((a) => (
              <li key={a.id}>
                <a
                  href={`/api/v1/advisor/attachments/${a.id}/download`}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold text-foreground hover:border-primary hover:text-primary"
                >
                  {a.fileName}
                  {a.pageCount ? (
                    <span className="font-medium text-muted">{t('pages', { n: a.pageCount })}</span>
                  ) : null}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {request.requirement ? (
        <details className="group rounded-2xl border bg-background p-5">
          <summary className="cursor-pointer text-sm font-bold text-foreground">
            {t('requirement')}
            {masked > 0 ? (
              <span className="ml-2 text-xs font-medium text-muted">{t('masked', { n: masked })}</span>
            ) : null}
          </summary>
          <p className="mt-3 max-h-96 overflow-y-auto text-sm leading-7 whitespace-pre-line text-muted">
            {request.requirement}
          </p>
        </details>
      ) : null}
    </div>
  )
}
