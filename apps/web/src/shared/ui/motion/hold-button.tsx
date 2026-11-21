'use client'

import { Check } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'

const HOLD_MS = 1200

type Phase = 'idle' | 'holding' | 'done'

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
  onConfirm: () => void
  className?: string
}) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [nudge, setNudge] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function start() {
    if (phase !== 'idle') return
    setPhase('holding')
    timer.current = window.setTimeout(() => {
      setPhase('done')
      onConfirm()
    }, HOLD_MS)
  }

  function cancel() {
    if (phase !== 'holding') return
    window.clearTimeout(timer.current)
    setPhase('idle')
    setNudge(true)
  }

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
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        start()
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onKeyDown={(event) => {
        if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
          event.preventDefault()
          start()
        }
      }}
      onKeyUp={(event) => {
        if (event.key === ' ' || event.key === 'Enter') cancel()
      }}
      onContextMenu={(event) => event.preventDefault()}
      onAnimationEnd={() => setNudge(false)}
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
