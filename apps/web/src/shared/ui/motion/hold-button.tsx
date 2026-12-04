'use client'

import { Check } from 'lucide-react'
import { type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'

const HOLD_MS = 1200
const RING = 2 * Math.PI * 15
const SPARKS = [0, 45, 90, 135, 180, 225, 270, 315]

/** idle → holding(누르는 중) → working(동작 중) → done(성공). 실패하면 working에서 idle로 돌아가 다시 누를 수 있다 */
type Phase = 'idle' | 'holding' | 'working' | 'done'

/**
 * 확인 동작. 끝까지 눌렀을 때 부른다. Promise를 돌려주면 끝날 때까지 working이고, 거부되거나 false로 끝나면
 * 실패로 보고 idle로 돌아간다(완료 표시를 동작 전에 띄우지 않는다).
 */
export type HoldConfirm = () => unknown

function useHold(onConfirm: HoldConfirm, onHoldChange?: (holding: boolean) => void) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [nudge, setNudge] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const mounted = useRef(true)

  useEffect(
    () => () => {
      mounted.current = false
      window.clearTimeout(timer.current)
    },
    [],
  )

  function start() {
    if (phase !== 'idle') return
    setPhase('holding')
    onHoldChange?.(true)
    timer.current = window.setTimeout(() => {
      onHoldChange?.(false)
      setPhase('working')
      Promise.resolve(onConfirm()).then(
        (result) => mounted.current && setPhase(result === false ? 'idle' : 'done'),
        () => mounted.current && setPhase('idle'),
      )
    }, HOLD_MS)
  }

  function cancel() {
    if (phase !== 'holding') return
    window.clearTimeout(timer.current)
    setPhase('idle')
    setNudge(true)
    onHoldChange?.(false)
  }

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId)
      start()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
        event.preventDefault()
        start()
      }
    },
    onKeyUp: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === ' ' || event.key === 'Enter') cancel()
    },
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    onAnimationEnd: () => setNudge(false),
  }
  return { phase, nudge, handlers }
}

export function HoldButton({
  children,
  label,
  doneLabel,
  onConfirm,
  className,
}: {
  children: ReactNode
  label: string
  doneLabel: string
  onConfirm: HoldConfirm
  className?: string
}) {
  const { phase, nudge, handlers } = useHold(onConfirm)
  const content = (
    <span className="flex items-center gap-1.5">
      {phase === 'done' ? (
        <>
          <Check aria-hidden className="m-check-pop size-3.5" />
          {doneLabel}
        </>
      ) : (
        children
      )}
    </span>
  )

  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={phase === 'working'}
      {...handlers}
      className={cn(
        'relative inline-flex h-8 touch-none items-center justify-center overflow-hidden rounded-full bg-danger/12 px-4 text-xs font-bold text-danger transition-transform select-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:outline-none',
        phase === 'holding' && 'scale-[0.97]',
        nudge && 'm-hold-nudge',
        className,
      )}
    >
      {content}
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center bg-danger text-white"
        style={{
          clipPath: phase === 'idle' ? 'inset(0 100% 0 0)' : 'inset(0 0 0 0)',
          transition:
            phase === 'holding'
              ? `clip-path ${HOLD_MS}ms linear`
              : 'clip-path 450ms cubic-bezier(0.34, 1.3, 0.64, 1)',
        }}
      >
        {content}
      </span>
    </button>
  )
}

export function HoldIconButton({
  children,
  label,
  hint,
  onConfirm,
  onHoldChange,
  className,
}: {
  children: ReactNode
  label: string
  hint: string
  onConfirm: HoldConfirm
  onHoldChange?: (holding: boolean) => void
  className?: string
}) {
  const { phase, nudge, handlers } = useHold(onConfirm, onHoldChange)

  return (
    <button
      type="button"
      aria-label={label}
      title={hint}
      aria-busy={phase === 'working'}
      {...handlers}
      className={cn(
        'group/hold relative grid size-9 shrink-0 touch-none place-items-center rounded-full text-inherit transition-[color,background-color,transform] select-none hover:bg-danger/10 hover:text-danger focus-visible:ring-2 focus-visible:ring-danger focus-visible:outline-none',
        phase !== 'idle' && 'scale-110 bg-danger/10 text-danger',
        nudge && 'm-hold-nudge',
        className,
      )}
    >
      <svg
        aria-hidden
        viewBox="0 0 36 36"
        className="pointer-events-none absolute inset-0 size-full -rotate-90"
      >
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={RING}
          style={{
            strokeDashoffset: phase === 'idle' ? RING : 0,
            opacity: phase === 'idle' ? 0 : 1,
            transition:
              phase === 'holding'
                ? `stroke-dashoffset ${HOLD_MS}ms linear, opacity 120ms ease`
                : 'stroke-dashoffset 420ms cubic-bezier(0.34, 1.3, 0.64, 1), opacity 300ms ease',
          }}
        />
      </svg>
      <span className={cn(phase === 'holding' && 'm-hold-shake', phase === 'done' && 'm-lid-pop')}>
        {children}
      </span>
      {phase === 'done'
        ? SPARKS.map((deg) => (
            <span
              key={deg}
              aria-hidden
              className="m-spark pointer-events-none absolute top-1/2 left-1/2 size-1.5 rounded-full bg-danger"
              style={{ ['--spark-angle' as string]: `${deg}deg` }}
            />
          ))
        : null}
    </button>
  )
}
