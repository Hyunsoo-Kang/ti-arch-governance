'use client'

// Kokonut UI AI Loading State v2.0.0(MIT, kokonutui.com)의 동작을 옮김
// motion 라이브러리 없이 CSS 전환·키프레임으로 다시 짰다(시간값은 contracts/ui-motion.md "Agent steps").

import { type CSSProperties, useEffect, useId, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import {
  type AgentStep,
  type AgentStepStatus,
  type AgentStepsLabels,
  formatDuration,
  formatStepTime,
  isAllDone,
  titleOf,
} from './agent-steps-format'

export type { AgentStep, AgentStepStatus } from './agent-steps-format'

const EASE = 'cubic-bezier(0.23,1,0.32,1)'
const LINE = 24
const MAX_LINES = 3
const TICK_MS = 500
const SEP = '·'

// motion.css 는 건드리지 않기로 해서 이 컴포넌트 전용 키프레임을 한 번 같이 그린다
const CSS = `
@keyframes ag-spin { to { transform: rotate(360deg); } }
@keyframes ag-wave { 50% { opacity: .3; } }
@keyframes ag-fade { from { opacity: 0; } to { opacity: 1; } }
.ag-spin { animation: ag-spin .8s linear infinite; transform-origin: center; }
.ag-wave { animation: ag-wave 1.6s ease-in-out infinite; }
.ag-fade { animation: ag-fade .2s ease-out both; }
@media (prefers-reduced-motion: reduce) {
  .ag-root, .ag-root * { transition: none !important; animation: none !important; }
}
`

interface StepTime {
  start: number
  end?: number
}

/** running 으로 바뀐 순간부터 done/error 까지 잰다. pending 으로 돌아가면 기록을 지운다. */
function useStepTimes(steps: AgentStep[]) {
  const [times, setTimes] = useState<Record<string, StepTime>>({})
  useEffect(() => {
    // 상태가 바뀐 "시각"이 필요해서 그리기 뒤에 기록한다(그리기 중 Date.now 는 순수하지 않다)
    setTimes((prev) => {
      const now = Date.now()
      const next: Record<string, StepTime> = {}
      for (const step of steps) {
        const t = prev[step.id]
        if (step.status === 'pending') continue
        if (step.status === 'running') {
          // 끝났던 단계가 다시 돌면 처음부터 잰다
          next[step.id] = !t || t.end !== undefined ? { start: now } : t
        } else if (t) next[step.id] = t.end === undefined ? { ...t, end: now } : t
      }
      const keys = Object.keys(next)
      const changed = keys.length !== Object.keys(prev).length || keys.some((k) => next[k] !== prev[k])
      return changed ? next : prev
    })
  }, [steps])
  return times
}

function StepIcon({ status }: { status: AgentStepStatus }) {
  const layer = (on: boolean): CSSProperties => ({
    opacity: on ? 1 : 0,
    filter: on ? 'blur(0)' : 'blur(2px)',
    transition: `opacity .18s ${EASE}, filter .18s ${EASE}`,
  })
  const done = status === 'done'
  return (
    <span aria-hidden className="relative block size-4">
      <span className="absolute inset-0 grid place-items-center" style={layer(status === 'pending')}>
        <span className="size-1.5 rounded-full bg-[var(--muted)] opacity-50" />
      </span>
      <svg viewBox="0 0 16 16" className="absolute inset-0 size-4" style={layer(status === 'running')}>
        <circle cx="8" cy="8" r="6" fill="none" stroke="var(--border)" strokeWidth="2" />
        <g className={status === 'running' ? 'ag-spin' : undefined}>
          <circle
            cx="8"
            cy="8"
            r="6"
            fill="none"
            stroke="var(--st-accepted)"
            strokeWidth="2"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="0.28 1"
          />
        </g>
      </svg>
      <svg viewBox="0 0 16 16" className="absolute inset-0 size-4" style={layer(done)}>
        <path
          d="M3.5 8.5l3 3 6-7"
          fill="none"
          stroke="var(--st-accepted)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={done ? 0 : 1}
          // 그릴 때만 지연·전환을 주고, 지울 때는 바로 없앤다(다시 돌 때 체크가 거꾸로 지워지는 모습 방지)
          style={{ transition: done ? `stroke-dashoffset .3s ${EASE} .05s` : 'none' }}
        />
      </svg>
      <svg viewBox="0 0 16 16" className="absolute inset-0 size-4" style={layer(status === 'error')}>
        <path
          d="M4.5 4.5l7 7M11.5 4.5l-7 7"
          fill="none"
          stroke="var(--st-rejected)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}

function StepLabel({ label, status }: { label: string; status: AgentStepStatus }) {
  const tone = {
    pending: 'text-muted/60',
    running: 'text-foreground',
    done: 'text-muted',
    error: 'text-danger',
  }[status]
  return (
    <span className={cn('min-w-0 text-sm leading-5 transition-colors duration-200', tone)}>
      {status === 'running' ? (
        <>
          <span className="sr-only">{label}</span>
          <span aria-hidden className="whitespace-pre-wrap">
            {Array.from(label).map((ch, i) => (
              <span key={`${i}-${ch}`} className="ag-wave" style={{ animationDelay: `${i * 0.05}s` }}>
                {ch}
              </span>
            ))}
          </span>
        </>
      ) : (
        label
      )}
    </span>
  )
}

/** 실행 중 단계의 최근 로그 3줄. 새 줄이 오면 위로 밀어 올린다. */
function StepLog({ lines }: { lines: string[] }) {
  const visible = Math.min(lines.length, MAX_LINES)
  const offset = Math.max(0, lines.length - MAX_LINES)
  const mask = lines.length > 2 ? 'linear-gradient(to bottom, rgb(0 0 0 / .25), black 70%)' : undefined
  return (
    <div
      className="mt-1 overflow-hidden font-mono text-xs text-muted"
      style={{
        height: LINE * visible,
        transition: 'height 240ms ease-out',
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    >
      <ol style={{ transform: `translateY(-${offset * LINE}px)`, transition: 'transform 300ms ease-out' }}>
        {lines.map((line, i) => (
          <li key={i} className="ag-fade flex items-center gap-2" style={{ height: LINE }}>
            <span className="w-5 shrink-0 text-right tabular-nums text-muted/60">{i + 1}</span>
            <span className="min-w-0 truncate text-foreground/80">{line}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** 에이전트가 도구를 차례로 쓰는 과정을 접히는 단계 목록으로 보여 준다. */
export function AgentSteps({
  steps,
  labels,
  collapseWhenDone = true,
  className,
  listClassName,
}: {
  steps: AgentStep[]
  labels: AgentStepsLabels
  collapseWhenDone?: boolean
  className?: string
  /** 단계 목록(ol)에 덧붙일 클래스. 긴 기록을 스크롤로 가둘 때 */
  listClassName?: string
}) {
  const listId = useId()
  const allDone = isAllDone(steps)
  const failed = steps.some((s) => s.status === 'error')
  const times = useStepTimes(steps)

  // 이미 끝난 채로 그려지면 접힌 채 시작한다(펼쳤다 접히는 움직임 없이)
  const [open, setOpen] = useState(() => !(allDone && collapseWhenDone))
  const [prevDone, setPrevDone] = useState(allDone)
  if (prevDone !== allDone) {
    setPrevDone(allDone)
    if (allDone && collapseWhenDone) setOpen(false)
    else if (!allDone) setOpen(true)
  }

  const starts = Object.values(times).map((t) => t.start)
  const ends = Object.values(times).flatMap((t) => (t.end === undefined ? [] : [t.end]))
  const startedAt = starts.length > 0 ? Math.min(...starts) : null
  const active = startedAt !== null && !allDone && !failed

  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!active) return
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, TICK_MS)
    const first = window.setTimeout(tick, 0)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(first)
    }
  }, [active])

  const totalMs = allDone && startedAt !== null && ends.length > 0 ? Math.max(...ends) - startedAt : null
  const title = titleOf(steps, labels, totalMs)
  const meta = active
    ? formatDuration(now - startedAt)
    : allDone
      ? `${SEP} ${labels.stepCount(steps.length)}`
      : null

  return (
    <div className={cn('ag-root w-full', className)}>
      <style>{CSS}</style>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center gap-2 rounded-md py-1 text-left"
      >
        <output
          className={cn('min-w-0 truncate text-sm font-semibold', failed ? 'text-danger' : 'text-foreground')}
        >
          {title}
        </output>
        {meta ? <span className="shrink-0 text-xs tabular-nums text-muted">{meta}</span> : null}
        <span className="sr-only">{labels.toggle}</span>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="ml-auto size-4 shrink-0 text-muted"
          style={{ transform: open ? 'rotate(180deg)' : 'none', transition: `transform 200ms ${EASE}` }}
        >
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      <div
        id={listId}
        className="grid"
        style={{
          gridTemplateRows: open ? '1fr' : '0fr',
          opacity: open ? 1 : 0,
          transition: 'grid-template-rows .25s ease-out, opacity .25s ease-out',
        }}
        inert={!open}
      >
        <ol className={cn('min-h-0 overflow-hidden pt-2', listClassName)}>
          {steps.map((step, i) => {
            const t = times[step.id]
            const last = i === steps.length - 1
            return (
              <li key={step.id} className={cn('relative flex gap-3', !last && 'pb-3')}>
                <span className="pt-0.5">
                  <StepIcon status={step.status} />
                </span>
                {last ? null : (
                  // 아이콘 아래에서 다음 줄 아이콘 위까지 잇는 선. 끝나면 위에서 아래로 찬다.
                  <span
                    aria-hidden
                    className="absolute top-[22px] bottom-0.5 left-[7.5px] w-px bg-[var(--border)]"
                  >
                    <span
                      className="block size-full origin-top bg-[var(--st-accepted)]"
                      style={{
                        transform: `scaleY(${step.status === 'done' ? 1 : 0})`,
                        transition: `transform 500ms ${EASE}`,
                      }}
                    />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <StepLabel label={step.label} status={step.status} />
                    {t?.end !== undefined ? (
                      <span className="ag-fade ml-auto shrink-0 text-xs tabular-nums text-muted">
                        {formatStepTime(t.end - t.start)}
                      </span>
                    ) : null}
                  </div>
                  {step.status === 'running' && step.detail && step.detail.length > 0 ? (
                    <StepLog lines={step.detail} />
                  ) : null}
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
