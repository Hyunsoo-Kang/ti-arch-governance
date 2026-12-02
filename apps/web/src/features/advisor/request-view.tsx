'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { CircleAlert, LayoutTemplate, ListTree, Quote, RefreshCw, ShieldOff, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { prefersReducedMotion } from '@/shared/ui/motion/spring'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { ProjectSelect } from '@/shared/ui/project-select'
import { AdrDraftDialog } from './adr-draft-dialog'
import { ClaimItem } from './claim-item'
import { Feedback } from './feedback'
import { ResearchOrbit } from './research-orbit'
import { type ActionContext, type ActionName, buildSurface, claimAnchor, contains } from './surface/a2ui'
import { SurfaceRenderer } from './surface/surface-renderer'
import { useSurfaceView } from './surface/use-surface-view'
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
        <blockquote className="flex gap-3 rounded-xl border bg-background px-4 py-3 text-sm leading-relaxed">
          <Quote aria-hidden className="mt-0.5 size-4 shrink-0 text-link" />
          <div className="min-w-0">
            <p className="font-bold text-foreground">
              {t('proposed', {
                division:
                  divisions.find((d) => d.code === proposed.divisionCode)?.name ?? proposed.divisionCode,
              })}
              {proposed.newProjectName ? ` · ${t('newProject', { name: proposed.newProjectName })}` : ''}
            </p>
            <p className="mt-1 text-muted">{proposed.reason}</p>
          </div>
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

/** 다시 생성: 같은 요구사항으로 새 권고를 만들고 그 화면으로 간다 */
function useRegenerate(id: string) {
  const problem = useProblemMessage()
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = () => {
    setBusy(true)
    setError(null)
    void unwrap(api.POST('/api/v1/advisor/requests/{id}/regenerate', { params: { path: { id } } }))
      .then((created) => router.push(`/advisor/${created.id}`))
      .catch((cause: unknown) => {
        setBusy(false)
        setError(problem(cause))
      })
  }
  return { run, busy, error }
}

function Regenerate({ id, label }: { id: string; label: string }) {
  const { run, busy, error } = useRegenerate(id)
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        className="shrink-0 rounded-full whitespace-nowrap"
        disabled={busy}
        onClick={run}
      >
        <RefreshCw aria-hidden className="size-4" />
        {label}
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}

/** 결과 화면 "다시 생성" 버튼의 확인(009 FR-013: AI 버튼은 사람 확인 흐름만 연다) */
function RegenerateConfirm({
  id,
  open,
  onOpenChange,
}: {
  id: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('advisor.surface')
  const { run, busy, error } = useRegenerate(id)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-black text-brand">{t('regenerateTitle')}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
                {t('regenerateLead')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <div className="flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="outline" className="rounded-full">
                {t('cancel')}
              </Button>
            </Dialog.Close>
            <Button type="button" className="rounded-full" disabled={busy} onClick={run}>
              <RefreshCw aria-hidden className="size-4" />
              {t('regenerateConfirm')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 결과 화면 안의 주장으로 옮겨 가 초점을 준다. 닫힌 탭 안이면 그 탭을 먼저 연다 */
function reveal(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const panel = el.closest<HTMLElement>('[role="tabpanel"][hidden]')
  const tab = panel ? document.getElementById(panel.getAttribute('aria-labelledby') ?? '') : null
  tab?.click()
  requestAnimationFrame(() => {
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  })
}

function AdviceView({ request, advice }: { request: AiRequest; advice: NonNullable<AiRequest['advice']> }) {
  const t = useTranslations('advisor.result')
  const ts = useTranslations('advisor.surface')
  const [trace, setTrace] = useState(false)
  const surface = useMemo(() => (request.surface ? buildSurface(request.surface) : null), [request.surface])
  const fallback = request.surface?.fallback ?? false
  const reason = request.surface?.fallbackReason ?? null
  const [stored, setView] = useSurfaceView()
  // 기본 배치로 떨어진 화면은 기본 보기와 내용이 같아 전환 없이 그 화면만 보인다
  const showSurface = surface !== null && surface.tree !== null && (fallback || stored === 'ai')
  const [adr, setAdr] = useState<{ open: boolean; keys?: string[] }>({ open: false })
  const [regenerate, setRegenerate] = useState(false)
  const [announce, setAnnounce] = useState('')
  const feedbackRef = useRef<HTMLDivElement>(null)
  const attachmentName = useCallback(
    (id: string) => request.attachments.find((a) => a.id === id)?.fileName ?? id,
    [request.attachments],
  )

  const onAction = useCallback(
    (name: ActionName, context: ActionContext) => {
      const keys = context.claims ?? []
      if (name === 'open_adr_draft') setAdr({ open: true, keys: [...keys] })
      if (name === 'regenerate') setRegenerate(true)
      if (name === 'feedback') {
        const box = feedbackRef.current
        box?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
        box?.querySelector<HTMLElement>('[role="radio"]')?.focus({ preventScroll: true })
      }
      if (name === 'add_ground' && surface) {
        // 007 "근거로 넣기"는 편집기 안 흐름이라 여기서는 확인된 인용을 복사하고 그 주장으로 옮겨 간다
        const refs = [
          ...new Set(
            keys.flatMap((k) =>
              (Object.hasOwn(surface.data.claims, k) ? (surface.data.claims[k]?.citations ?? []) : []).map(
                (c) => c.ref,
              ),
            ),
          ),
        ]
        if (keys[0]) reveal(claimAnchor(keys[0]))
        if (refs.length === 0) {
          setAnnounce(ts('addGroundNone'))
          return
        }
        void navigator.clipboard
          .writeText(refs.join('\n'))
          .then(() => setAnnounce(ts('addGroundCopied', { n: refs.length })))
          .catch(() => setAnnounce(refs.join(' · ')))
      }
    },
    [surface, ts],
  )

  const notes = [
    advice.noVerifiedGrounds ? t('noVerified') : null,
    showSurface && contains(surface.tree, 'ScopeNote') ? null : advice.scopeNote,
    request.limitReached ? t('limitReached') : null,
    request.excludedByPolicy > 0 ? t('excluded', { n: request.excludedByPolicy }) : null,
    request.providerNote === 'fallback' ? t('fallback') : null,
  ].filter((n): n is string => Boolean(n))
  const noteList =
    notes.length > 0 ? (
      <ul className="flex flex-col gap-1.5">
        {notes.map((n) => (
          <li key={n} className="flex items-start gap-2 text-sm text-st-waiver">
            <ShieldOff aria-hidden className="mt-0.5 size-4 shrink-0" />
            {n}
          </li>
        ))}
      </ul>
    ) : null
  const dial =
    !showSurface || !contains(surface.tree, 'VerifiedDial') ? (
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
    ) : null

  return (
    <div className="flex flex-col gap-6">
      {request.surface ? (
        <ViewBar
          canToggle={surface !== null && surface.tree !== null && !fallback}
          view={showSurface ? 'ai' : 'basic'}
          onChange={setView}
          note={
            surface === null || surface.tree === null
              ? ts('unsupported')
              : fallback && reason
                ? ts(`fallbackReason.${reason}`)
                : null
          }
        />
      ) : null}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {announce ? (
        <p
          key={announce}
          className="m-rise self-start rounded-full bg-sky px-4 py-1.5 text-xs font-bold text-brand"
        >
          {announce}
        </p>
      ) : null}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {showSurface ? (
          <article key="surface" className="flex min-w-0 flex-col gap-6">
            {noteList}
            <SurfaceRenderer surface={surface} onAction={onAction} attachmentName={attachmentName} />
          </article>
        ) : (
          <article key="basic" className="m-rise flex min-w-0 flex-col gap-10">
            <header className="flex flex-col gap-3">
              <p className="font-mono text-xs font-bold tracking-[0.3em] text-link">{t('eyebrow')}</p>
              <p className="text-xl leading-relaxed font-bold text-foreground">{advice.summary}</p>
              {noteList}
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
                    <span className="font-mono text-sm font-bold text-muted tabular-nums">
                      {claims.length}
                    </span>
                  </h2>
                  {claims.length === 0 ? (
                    <p className="py-5 text-sm text-muted">{t('emptySection')}</p>
                  ) : (
                    <ol className="divide-y">
                      {claims.map((c) => (
                        <ClaimItem key={c.key} claim={c} attachmentName={attachmentName} />
                      ))}
                    </ol>
                  )}
                </section>
              )
            })}
          </article>
        )}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-20 lg:self-start">
          {dial}
          <AdrDraftDialog
            requestId={request.id}
            advice={advice}
            open={adr.open}
            initialKeys={adr.keys}
            onOpenChange={(open) => setAdr((prev) => ({ ...prev, open }))}
          />
          <div ref={feedbackRef} className="scroll-mt-24">
            <Feedback id={request.id} rating={request.feedback} comment={request.feedbackComment} />
          </div>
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
      <RegenerateConfirm id={request.id} open={regenerate} onOpenChange={setRegenerate} />
    </div>
  )
}

/** AI 배치 ↔ 기본 보기(009 US4). 기본 배치로 떨어진 화면은 전환 대신 "기본 보기" 표시와 사유 */
function ViewBar({
  canToggle,
  view,
  onChange,
  note,
}: {
  canToggle: boolean
  view: 'ai' | 'basic'
  onChange: (view: 'ai' | 'basic') => void
  note: string | null
}) {
  const t = useTranslations('advisor.surface')
  return (
    <div className="flex flex-wrap items-center gap-3">
      {canToggle ? (
        <SegmentedControl
          label={t('viewLabel')}
          size="sm"
          value={view}
          options={(['ai', 'basic'] as const).map((v) => ({
            value: v,
            label: t(`view.${v}`),
            caption: t(`viewCaption.${v}`),
          }))}
          onChange={onChange}
        />
      ) : (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-3 py-1 text-xs font-bold text-muted">
            <LayoutTemplate aria-hidden className="size-3.5" />
            {t('basicBadge')}
          </span>
          {note ? <span className="text-xs text-muted">{note}</span> : null}
        </>
      )}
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
