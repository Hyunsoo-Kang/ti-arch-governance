'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import {
  Ban,
  ChevronDown,
  CircleAlert,
  Download,
  EyeOff,
  FileText,
  Info,
  LayoutTemplate,
  ListTree,
  Plus,
  RefreshCw,
  ShieldOff,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { prefersReducedMotion } from '@/shared/ui/motion/spring'
import { AdrDraftDialog } from './adr-draft-dialog'
import { ClaimItem } from './claim-item'
import { Feedback } from './feedback'
import { RequestHeader, RUNNING } from './request-header'
import { ResearchLive } from './research-live'
import { ScopeConfirm } from './scope-confirm'
import { type ActionContext, type ActionName, buildSurface, claimAnchor, contains } from './surface/a2ui'
import { SurfaceRenderer } from './surface/surface-renderer'
import { useSurfaceView } from './surface/use-surface-view'
import { TraceView } from './trace-view'
import { SupportCounts, VerifiedDial } from './verified-dial'

type AiRequest = Schemas['AiRequestDto']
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
  const side = <Requirement request={r} defaultOpen />
  return (
    <div className="flex flex-col gap-6 px-4 pb-16 sm:px-6 lg:px-8">
      <RequestHeader request={r} divisions={divisions} />
      <p className="sr-only" aria-live="polite">
        {t(`status.${r.status}`)}
      </p>
      {running ? <TwoColumn main={<ResearchLive request={r} />} side={side} /> : null}
      {r.status === 'awaiting_scope' ? (
        <TwoColumn main={<ScopeConfirm request={r} divisions={divisions} />} side={side} />
      ) : null}
      {r.status === 'failed' ? <TwoColumn main={<Failed request={r} />} side={side} /> : null}
      {r.status === 'canceled' ? <TwoColumn main={<Canceled />} side={side} /> : null}
      {r.status === 'completed' && r.advice ? <AdviceView request={r} advice={r.advice} /> : null}
      {r.status === 'completed' ? <Requirement request={r} defaultOpen={!r.advice} /> : null}
    </div>
  )
}

/** 진행·확인·실패 화면: 왼쪽 본문, 오른쪽(모바일은 아래) 보낸 요구사항 */
function TwoColumn({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
      <div className="min-w-0">{main}</div>
      <div className="min-w-0 lg:sticky lg:top-20">{side}</div>
    </div>
  )
}

function Failed({ request }: { request: AiRequest }) {
  const t = useTranslations('advisor.request')
  return (
    <section
      aria-labelledby="failed-title"
      className="m-rise flex flex-col gap-5 rounded-2xl bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-danger/10 text-danger"
        >
          <CircleAlert className="m-bell-ring size-6" />
        </span>
        <div className="min-w-0">
          <h2 id="failed-title" className="text-lg font-black text-brand sm:text-xl">
            {t('failedTitle')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-foreground">
            {t(`failure.${request.failure ?? 'provider_error'}`)}
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-2 rounded-xl bg-background p-4 text-sm leading-relaxed text-muted">
        <li className="flex items-start gap-2">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-link" />
          {t('failedLead')}
        </li>
        {request.progress.toolCalls > 0 ? (
          <li className="flex items-start gap-2">
            <ListTree aria-hidden className="mt-0.5 size-4 shrink-0 text-link" />
            {t('failedProgress', { calls: request.progress.toolCalls, examined: request.progress.examined })}
          </li>
        ) : null}
      </ul>
      <div className="flex flex-wrap items-start gap-2">
        <Regenerate id={request.id} label={t('retry')} primary />
        <Button asChild variant="ghost" className="rounded-full">
          <Link href="/advisor/new">
            <Plus aria-hidden className="size-4" />
            {t('newRequest')}
          </Link>
        </Button>
      </div>
    </section>
  )
}

function Canceled() {
  const t = useTranslations('advisor.request')
  return (
    <section
      aria-labelledby="canceled-title"
      className="m-rise flex flex-col gap-5 rounded-2xl bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-muted"
        >
          <Ban className="size-6" />
        </span>
        <div className="min-w-0">
          <h2 id="canceled-title" className="text-lg font-black text-brand sm:text-xl">
            {t('canceled')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{t('canceledLead')}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild className="rounded-full">
          <Link href="/advisor/new">
            <Plus aria-hidden className="size-4" />
            {t('newRequest')}
          </Link>
        </Button>
        <Button asChild variant="ghost" className="rounded-full">
          <Link href="/advisor">{t('backToList')}</Link>
        </Button>
      </div>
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

function Regenerate({
  id,
  label,
  primary = false,
  className,
}: {
  id: string
  label: string
  primary?: boolean
  className?: string
}) {
  const { run, busy, error } = useRegenerate(id)
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Button
        type="button"
        variant={primary ? 'primary' : 'outline'}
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
  const ta = useTranslations('advisor.request.aside')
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
      <AsideGroup label={ta('grounds')}>
        <div className="flex flex-col items-center gap-3">
          <VerifiedDial verified={advice.citationVerified} total={advice.citationTotal} />
          <p className="text-center text-xs leading-relaxed text-muted">
            {t('dialNote', {
              verified: advice.citationVerified,
              total: advice.citationTotal,
              removed: advice.citationRemoved,
            })}
          </p>
          <SupportCounts support={advice.support} />
        </div>
      </AsideGroup>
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
        <aside
          aria-label={ta('label')}
          className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl bg-surface shadow-card lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto"
        >
          {dial}
          <AsideGroup label={ta('next')}>
            <div className="flex flex-col gap-2">
              <AdrDraftDialog
                requestId={request.id}
                advice={advice}
                open={adr.open}
                initialKeys={adr.keys}
                onOpenChange={(open) => setAdr((prev) => ({ ...prev, open }))}
                triggerClassName="w-full"
              />
              <Regenerate id={request.id} label={t('regenerate')} className="[&>button]:w-full" />
              <Button
                type="button"
                variant="ghost"
                className="w-full rounded-full"
                onClick={() => setTrace((v) => !v)}
                aria-expanded={trace}
              >
                <ListTree aria-hidden className="size-4" />
                {trace ? t('hideTrace') : t('showTrace')}
              </Button>
            </div>
            {trace ? (
              <div className="m-rise mt-3">
                <TraceView id={request.id} />
              </div>
            ) : null}
          </AsideGroup>
          <div ref={feedbackRef} className="scroll-mt-24">
            <AsideGroup label={ta('feedback')}>
              <Feedback id={request.id} rating={request.feedback} comment={request.feedbackComment} />
            </AsideGroup>
          </div>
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

function AsideGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 p-5">
      <p className="text-xs font-black text-muted">{label}</p>
      {children}
    </div>
  )
}

const KB = 1024

function fileSize(bytes: number): string {
  return bytes >= KB * KB ? `${(bytes / KB / KB).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / KB))}KB`
}

/** 보낸 요구사항(가림 처리 원문)과 첨부. 진행·확인 화면에서는 펼친 채, 결과 화면에서는 접힌 채 시작한다 */
function Requirement({ request, defaultOpen }: { request: AiRequest; defaultOpen: boolean }) {
  const t = useTranslations('advisor.request')
  const masked = Object.values(request.redactions).reduce((a, b) => a + b, 0)
  if (!request.requirement && request.attachments.length === 0) return null
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-surface p-5 shadow-card">
      {request.requirement ? (
        <details open={defaultOpen} className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-bold text-foreground [&::-webkit-details-marker]:hidden">
            <FileText aria-hidden className="size-4 shrink-0 text-link" />
            <span>{t('requirement')}</span>
            {masked > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
                <EyeOff aria-hidden className="size-3" />
                {t('masked', { n: masked })}
              </span>
            ) : null}
            <ChevronDown
              aria-hidden
              className="ml-auto size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <p className="mt-3 max-h-[28rem] overflow-y-auto rounded-xl bg-background p-4 text-sm leading-7 break-keep whitespace-pre-line text-foreground/85">
            {request.requirement}
          </p>
        </details>
      ) : null}
      {request.attachments.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold text-muted">{t('files')}</p>
          <ul aria-label={t('attachmentsLabel')} className="flex flex-col gap-1.5">
            {request.attachments.map((a) => (
              <li key={a.id}>
                <a
                  href={`/api/v1/advisor/attachments/${a.id}/download`}
                  className="group/file flex items-center gap-3 rounded-xl bg-background px-3 py-2 text-sm font-bold text-foreground transition-colors hover:bg-surface-2"
                >
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 font-mono text-[10px] font-black text-link uppercase"
                  >
                    {a.mediaType}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{a.fileName}</span>
                  <span className="shrink-0 text-xs font-medium text-muted">
                    {a.pageCount ? `${t('pages', { n: a.pageCount })} · ` : ''}
                    {fileSize(a.sizeBytes)}
                  </span>
                  <Download
                    aria-hidden
                    className="size-4 shrink-0 text-muted transition-transform group-hover/file:translate-y-0.5 motion-reduce:transition-none"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
