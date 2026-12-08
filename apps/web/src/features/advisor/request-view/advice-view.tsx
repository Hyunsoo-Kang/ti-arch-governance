'use client'

import type { Schemas } from '@tig/api-client'
import { ListTree, ShieldOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { prefersReducedMotion } from '@/shared/ui/motion/spring'
import { AdrDraftDialog } from '../adr-draft-dialog'
import { type AdviceSection, type AdviceStage, visibleSections } from '../advice-sections'
import { AssumptionList, DirectionsCompare, QuestionChecklist } from '../stage-lists'
import { ClaimItem } from '../claim-item'
import { Feedback } from '../feedback'
import { type ActionContext, type ActionName, buildSurface, claimAnchor, contains } from '../surface/a2ui'
import { SurfaceRenderer } from '../surface/surface-renderer'
import { useSurfaceView } from '../surface/use-surface-view'
import { TraceView } from '../trace-view'
import { SupportCounts, VerifiedDial } from '../verified-dial'
import { CoverageMeter } from './coverage-meter'
import { FollowUpPanel } from '../follow-up/follow-up-panel'
import { AssumptionChecks, ConcernMap, ExperiencePanel } from './grounding-panels'
import { Regenerate, RegenerateConfirm } from './regenerate'
import { Continuations, ContinueToRfp, StageJourney } from './stage-links'
import { ViewBar } from './view-bar'
import { EmptyState } from '@/shared/ui/empty-state'
import { cn } from '@/shared/lib/cn'
import { STAGE_META } from '../stage-badge'
import { SectionPager } from '../section-pager'

type AiRequest = Schemas['AiRequestDto']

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

export function AdviceView({
  request,
  advice,
}: {
  request: AiRequest
  advice: NonNullable<AiRequest['advice']>
}) {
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
  const can = (action: ActionName) => request.actions.includes(action)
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
  const sections = visibleSections(advice.sections, request.stage)
  const pick = useCallback((key: string) => reveal(claimAnchor(key)), [])
  // 해 본 유형인지를 단계와 상관없이 맨 위에 — 처음인 관심사와 먼저 정할 빈칸을 내민다(047)
  const experience = (
    <ExperiencePanel
      experience={advice.experience}
      concerns={advice.concerns}
      gaps={advice.sections.gaps}
      onPick={pick}
      onDraft={can('open_adr_draft') ? (keys) => setAdr({ open: true, keys }) : undefined}
      map={<ConcernMap concerns={advice.concerns} onPick={pick} defaultOpen />}
    />
  )
  const assumptions = <AssumptionChecks checks={advice.assumptionChecks} basedOn={request.basedOn} />
  const presales = request.stage === 'presales'
  const dial =
    !showSurface || !contains(surface.tree, 'VerifiedDial') ? (
      <div className="flex flex-col gap-3 border-t border-dashed pt-4">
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
      <StageJourney request={request} canContinue={can('regenerate')} />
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
            {experience}
            {noteList}
            {assumptions}
            <SurfaceRenderer
              surface={surface}
              stage={request.stage}
              requestId={request.id}
              paged
              onAction={onAction}
              attachmentName={attachmentName}
            />
          </article>
        ) : (
          <article key="basic" className="m-rise flex min-w-0 flex-col gap-10">
            {experience}
            <header className="flex flex-col gap-3">
              <p
                className={cn('font-mono text-xs font-bold tracking-[0.3em]', STAGE_META[request.stage].text)}
              >
                {t(`eyebrow.${request.stage}`)}
              </p>
              <p className="text-xl leading-relaxed font-bold text-foreground">{advice.summary}</p>
              {noteList}
            </header>
            {assumptions}
            {sections.length === 0 ? <EmptyState compact title={ts('empty')} /> : null}
            <SectionPager
              tone={STAGE_META[request.stage].text}
              pages={sections.map((s, index) => {
                const claims = advice.sections[s]
                return {
                  id: s,
                  title: t(`sections.${s}`),
                  count: claims.length,
                  content: (
                    <section aria-labelledby={`section-${s}`} className="flex flex-col">
                      <h2
                        id={`section-${s}`}
                        className="flex items-baseline gap-3 border-b pb-3 text-lg font-black text-brand"
                      >
                        <span className={cn('font-mono text-sm', STAGE_META[request.stage].text)}>
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        {t(`sections.${s}`)}
                        <span className="font-mono text-sm font-bold text-muted tabular-nums">
                          {claims.length}
                        </span>
                      </h2>
                      <SectionBody
                        section={s}
                        claims={claims}
                        stage={request.stage}
                        requestId={request.id}
                        attachmentName={attachmentName}
                      />
                    </section>
                  ),
                }
              })}
            />
          </article>
        )}
        <aside
          aria-label={ta('label')}
          className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl bg-surface shadow-card lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto"
        >
          <AsideGroup label={ta('grounds')}>
            <CoverageMeter coverage={advice.coverage} />
            {dial}
          </AsideGroup>
          <AsideGroup label={ta('followUp')}>
            <FollowUpPanel
              requestId={request.id}
              onPick={pick}
              onDraft={can('open_adr_draft') ? (keys) => setAdr({ open: true, keys }) : undefined}
            />
          </AsideGroup>
          <AsideGroup label={ta('next')}>
            <div className="flex flex-col gap-2">
              {presales && can('regenerate') ? <ContinueToRfp id={request.id} /> : null}
              {can('open_adr_draft') ? (
                <AdrDraftDialog
                  requestId={request.id}
                  advice={advice}
                  open={adr.open}
                  initialKeys={adr.keys}
                  onOpenChange={(open) => setAdr((prev) => ({ ...prev, open }))}
                  triggerClassName="w-full"
                />
              ) : null}
              {can('regenerate') ? (
                <Regenerate id={request.id} label={t('regenerate')} className="[&>button]:w-full" />
              ) : null}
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
          {presales && request.continuations.length > 0 ? (
            <AsideGroup label={ta('continuations')}>
              <Continuations items={request.continuations} />
            </AsideGroup>
          ) : null}
          {can('feedback') ? (
            <div ref={feedbackRef} className="scroll-mt-24">
              <AsideGroup label={ta('feedback')}>
                <Feedback id={request.id} rating={request.feedback} comment={request.feedbackComment} />
              </AsideGroup>
            </div>
          ) : null}
        </aside>
      </div>
      {can('regenerate') ? (
        <RegenerateConfirm id={request.id} open={regenerate} onOpenChange={setRegenerate} />
      ) : null}
    </div>
  )
}

/** 기본 보기의 구역 본문 — 사전영업 브리프는 질문·방향·가정을 브리프 모양으로(AI 배치와 같게) */
function SectionBody({
  section,
  claims,
  stage,
  requestId,
  attachmentName,
}: {
  section: AdviceSection
  claims: Schemas['ClaimDto'][]
  stage: AdviceStage
  requestId: string
  attachmentName: (id: string) => string
}) {
  if (section === 'directions')
    return <DirectionsCompare claims={claims} anchor={claimAnchor} attachmentName={attachmentName} />
  if (stage === 'presales' && section === 'questions')
    return (
      <QuestionChecklist
        claims={claims}
        requestId={requestId}
        anchor={claimAnchor}
        attachmentName={attachmentName}
      />
    )
  if (stage === 'presales' && section === 'assumptions')
    return <AssumptionList claims={claims} anchor={claimAnchor} />
  return (
    <ol className="divide-y">
      {claims.map((c) => (
        <ClaimItem key={c.key} id={claimAnchor(c.key)} claim={c} attachmentName={attachmentName} />
      ))}
    </ol>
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
