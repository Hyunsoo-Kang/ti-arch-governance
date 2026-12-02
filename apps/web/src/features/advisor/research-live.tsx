'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { FileSearch, Quote, Wrench } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { type AgentStep, AgentSteps } from '@/shared/ui/agent-steps/agent-steps'
import type { AgentStepsLabels } from '@/shared/ui/agent-steps/agent-steps-format'
import { type StepLabelText, stepLabel } from '@/shared/ui/agent-steps/step-label'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import { formatClock, RUNNING, useNow } from './request-header'
import { ResearchOrbit } from './research-orbit'

type AiRequest = Schemas['AiRequestDto']
const LIVE_LINES = 6

/** 단계 라벨 문구(ko.json `chat.step`·`chat.steps`를 함께 쓴다) */
function useStepText() {
  const t = useTranslations('chat')
  return useMemo(() => {
    const steps: AgentStepsLabels = {
      preparing: t('steps.preparing'),
      workedFor: (d) => t('steps.workedFor', { d }),
      done: t('steps.done'),
      stoppedAt: (label) => t('steps.stoppedAt', { label }),
      stepCount: (n) => t('steps.stepCount', { n }),
      toggle: t('steps.toggle'),
    }
    const step: StepLabelText = {
      search: (q) => t('step.search', { q }),
      searchAll: t('step.searchAll'),
      getArtifact: (c) => t('step.getArtifact', { c }),
      getProject: (div, code) => t('step.getProject', { div, code }),
      getSystem: (name) => t('step.getSystem', { name }),
      checkTechnologies: (names) => t('step.checkTechnologies', { names }),
      more: (n) => t('step.more', { n }),
    }
    return { steps, step }
  }, [t])
}

/**
 * 조사 중 화면(FR-027): 경과 시간·도구 호출·살펴본 산출물·인용 후보를 세고,
 * 조사 기록(trace)을 요청과 같이 2초마다 읽어 에이전트 단계로 보인다.
 */
export function ResearchLive({ request }: { request: AiRequest }) {
  const t = useTranslations('advisor.request')
  const tools = useTranslations('advisor.request.tools')
  const text = useStepText()
  const running = RUNNING.has(request.status)
  const trace = useQuery({
    queryKey: ['advisor-trace-live', request.id],
    refetchInterval: running ? 2000 : false,
    queryFn: () =>
      unwrap(api.GET('/api/v1/advisor/requests/{id}/trace', { params: { path: { id: request.id } } })),
  })
  const calls = useMemo(() => trace.data ?? [], [trace.data])
  const now = useNow(running)
  const elapsed = now === null ? null : now - Date.parse(request.createdAt)

  const refs = useMemo(() => {
    // 나중에 다시 나온 인용이 뒤로 가게 해 "최근" 순서를 지킨다
    const order = new Map<string, number>()
    calls.forEach((c, i) => c.returnedCitations.forEach((ref, j) => order.set(ref, i * 1000 + j)))
    return [...order.entries()].sort((a, b) => a[1] - b[1]).map(([ref]) => ref)
  }, [calls])

  const steps = useMemo<AgentStep[]>(() => {
    const done: AgentStep[] = calls.map((c) => {
      const label = stepLabel(c.tool, c.args, text.step)
      const args = c.args as Record<string, unknown>
      const find = [args['query'], args['divisionCode']].find(
        (v): v is string => typeof v === 'string' && v.trim() !== '',
      )
      return {
        id: String(c.seq),
        label:
          c.tool === 'find_projects' && find
            ? t('live.findProjects', { q: find })
            : label === c.tool && tools.has(c.tool)
              ? tools(c.tool)
              : label,
        status: 'done',
      }
    })
    const lines = calls
      .flatMap((c) => c.returnedCitations)
      .slice(-LIVE_LINES)
      .map((ref) => t('live.returned', { ref }))
    const phase =
      request.status === 'verifying'
        ? 'verifying'
        : request.status === 'researching'
          ? 'thinking'
          : request.status === 'scoping'
            ? 'scoping'
            : 'queued'
    return [
      ...done,
      {
        id: `live-${request.status}`,
        label: t(`live.${phase}`),
        status: 'running',
        ...(lines.length > 0 ? { detail: lines } : {}),
      },
    ]
  }, [calls, request.status, t, text.step, tools])

  // 새 단계가 오면 목록 끝으로 따라간다(사람이 위로 올려 읽는 중이면 두고)
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = boxRef.current?.querySelector('ol')
    if (!list) return
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 120
    if (near) list.scrollTo({ top: list.scrollHeight })
  }, [steps.length])

  return (
    <section
      aria-labelledby="research-live-title"
      className="m-rise flex flex-col gap-6 rounded-2xl bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.3em] text-link">
            <span aria-hidden className="relative grid size-2 place-items-center">
              <span className="m-ping absolute inset-0 rounded-full bg-accent" />
              <span className="size-2 rounded-full bg-accent" />
            </span>
            {t('live.eyebrow')}
          </p>
          <h2 id="research-live-title" className="mt-2 text-xl font-black text-brand sm:text-2xl">
            {t(`status.${request.status}`)}
          </h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{t('runningLead')}</p>
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="text-[11px] font-bold text-muted">{t('live.elapsed')}</p>
          <p className="font-mono text-4xl leading-none font-black text-foreground tabular-nums sm:text-5xl">
            {elapsed === null ? '--:--' : formatClock(elapsed)}
          </p>
        </div>
      </div>

      <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <ResearchOrbit
          examined={request.progress.examined}
          active={running}
          recent={refs}
          className="mx-auto max-w-[15rem]"
        />
        <div className="flex min-w-0 flex-col gap-4">
          <dl className="grid grid-cols-3 divide-x divide-border rounded-xl bg-background py-3">
            <Stat icon={<Wrench aria-hidden className="size-3.5" />} label={t('live.calls')}>
              <RollingNumber value={request.progress.toolCalls} />
            </Stat>
            <Stat icon={<FileSearch aria-hidden className="size-3.5" />} label={t('live.examined')}>
              <RollingNumber value={request.progress.examined} />
            </Stat>
            <Stat icon={<Quote aria-hidden className="size-3.5" />} label={t('live.candidates')}>
              <RollingNumber value={refs.length} />
            </Stat>
          </dl>
          {refs.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-bold text-muted">{t('live.recent')}</p>
              <ul className="flex flex-wrap gap-1.5">
                {refs.slice(-6).map((ref) => (
                  <li
                    key={ref}
                    className="m-rise inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-background px-2.5 py-1 font-mono text-[11px] font-bold text-foreground"
                  >
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-st-accepted" />
                    <span className="truncate">{ref}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted">{t('live.waitingFirst')}</p>
          )}
        </div>
      </div>

      <div ref={boxRef} className="rounded-xl bg-background px-4 py-3">
        <p className="mb-1 text-[11px] font-bold text-muted">{t('live.log')}</p>
        <AgentSteps
          steps={steps}
          labels={text.steps}
          collapseWhenDone={false}
          listClassName="max-h-80 overflow-y-auto pr-1"
        />
      </div>
    </section>
  )
}

function Stat({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-3 sm:px-4">
      <dt className="flex items-center gap-1.5 truncate text-[11px] font-bold text-muted">
        {icon}
        <span className="truncate">{label}</span>
      </dt>
      <dd className="text-2xl leading-none font-black text-foreground sm:text-3xl">{children}</dd>
    </div>
  )
}
