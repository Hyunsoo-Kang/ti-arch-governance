'use client'

/**
 * @author: @dorianbaffier
 * @description: Dynamic Text. Morphing text where letters are physical
 * objects: shared letters travel to their new place on a spring arc, leaving
 * letters fall off the baseline, entering letters drop in and land, and digits
 * roll like a counter. Also has a `decode` mode (cells scramble and lock left
 * to right) and a `cycle` mode (the greeting rhythm).
 * @version: 2.0.0
 * @date: 2026-10-14
 * @license: MIT
 * @website: https://kokonutui.com
 * @github: https://github.com/kokonut-labs/kokonutui
 */

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { DecodeLayer } from './decode-layer'
import { MorphLayer } from './morph-layer'
import {
  DEFAULT_INTERVAL,
  DEFAULT_WORDS,
  type DynamicTextMode,
  type Greeting,
  holdFor,
  toGreeting,
} from './text'
import { useReducedMotionRef, useRunning } from './use-motion-gates'
interface DynamicTextProps {
  /**
   * `morph`: letters travel, fall and land. `decode`: monospace cells scramble
   * and lock left to right. `cycle`: morphs through `words` with a greeting
   * rhythm (a long first word, faster middle words, a hold on the last).
   */
  mode?: DynamicTextMode
  /** The string to show. Change it to animate. When set, `words` is ignored. */
  text?: string
  /** Words to rotate through when `text` is not set. */
  words?: (string | Greeting)[]
  /**
   * Milliseconds each word holds. In `cycle` mode this is the first word's
   * hold; the middle words speed up from there.
   */
  interval?: number
  /** Start over after the last word. Defaults to true, except in `cycle`. */
  loop?: boolean
  /** Called once the last word is shown. Never called when looping. */
  onComplete?: () => void
  className?: string
}

const DynamicText = ({
  mode = 'morph',
  text,
  words,
  interval,
  loop,
  onComplete,
  className,
}: DynamicTextProps) => {
  const list = (words ?? DEFAULT_WORDS[mode]).map(toGreeting)
  const count = list.length
  const hold = interval ?? DEFAULT_INTERVAL[mode]
  const repeat = loop ?? mode !== 'cycle'
  const controlled = text !== undefined
  const rootRef = useRef<HTMLSpanElement>(null)
  const reducedRef = useReducedMotionRef()
  const running = useRunning(rootRef)
  // Counts every advance; the shown word is derived from it.
  const [step, setStep] = useState(0)
  const index = repeat ? step % Math.max(count, 1) : Math.min(step, count - 1)
  const isLast = index === count - 1
  const isDone = !(controlled || repeat) && isLast
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    if (controlled || isDone || !running || count < 2) {
      return
    }
    const id = setTimeout(() => setStep((s) => s + 1), holdFor(mode, index, count, hold))
    return () => clearTimeout(id)
  }, [controlled, isDone, running, count, mode, index, hold])

  useEffect(() => {
    if (isDone) {
      onCompleteRef.current?.()
    }
  }, [isDone])

  const current: Greeting = controlled ? { text } : (list[index] ?? { text: '' })

  return (
    <span
      className={cn(
        'inline-block whitespace-pre tabular-nums [--dynamic-text-accent:var(--color-emerald-600)] dark:[--dynamic-text-accent:var(--color-emerald-400)]',
        className,
      )}
      lang={current.lang}
      ref={rootRef}
    >
      {/* Only announce text the app sets; words rotating on their own would
          talk over the reader every couple of seconds. */}
      <span aria-live={controlled ? 'polite' : 'off'} className="sr-only">
        {current.text}
      </span>
      {mode === 'decode' ? (
        <DecodeLayer reducedRef={reducedRef} running={running} text={current.text} />
      ) : (
        <MorphLayer reducedRef={reducedRef} text={current.text} />
      )}
    </span>
  )
}

export default DynamicText
