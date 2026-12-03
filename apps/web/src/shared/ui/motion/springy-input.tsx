'use client'

import {
  type ReactNode,
  type ComponentProps,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { cn } from '@/shared/lib/cn'
import { spring, useSpringLoop } from './spring'

type GlyphState = 'in' | 'out' | 'nope' | 'static'

interface Glyph {
  id: number
  char: string
  state: GlyphState
  delay: number
  left?: number
}

const GLYPH_CLASS: Record<GlyphState, string | undefined> = {
  in: 'm-ch-in',
  out: 'm-ch-out',
  nope: 'm-ch-nope',
  static: undefined,
}

let glyphSeq = 0
const nextId = (): number => (glyphSeq += 1)

function diff(prev: string, next: string): { start: number; removed: number; inserted: string } {
  let start = 0
  while (start < prev.length && start < next.length && prev[start] === next[start]) start += 1
  let tail = 0
  while (
    tail < prev.length - start &&
    tail < next.length - start &&
    prev[prev.length - 1 - tail] === next[next.length - 1 - tail]
  ) {
    tail += 1
  }
  return { start, removed: prev.length - start - tail, inserted: next.slice(start, next.length - tail) }
}

type SpringyInputProps = Omit<ComponentProps<'input'>, 'ref' | 'size'> & {
  label: string
  error?: string | undefined
  hint?: string | undefined
  trailing?: ReactNode
  size?: 'md' | 'sm'
  ref?: Ref<HTMLInputElement>
}

export function SpringyInput({
  label,
  error,
  hint,
  className,
  trailing,
  size = 'md',
  ref,
  onChange,
  onFocus,
  onBlur,
  ...props
}: SpringyInputProps) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const caretRef = useRef<HTMLSpanElement>(null)
  const labelRef = useRef<HTMLLabelElement>(null)
  const glyphEls = useRef(new Map<number, HTMLSpanElement>())
  const prev = useRef('')
  const composing = useRef(false)
  const composedIds = useRef(new Set<number>())
  const [glyphs, setGlyphs] = useState<Glyph[]>([])
  const [focused, setFocused] = useState(false)
  const [idle, setIdle] = useState(true)

  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  const springs = useMemo(
    () => ({ caret: spring(0, 700, 32), label: spring(0, 420, 26), scroll: spring(0, 600, 40) }),
    [],
  )
  const compact = size === 'sm'
  const all = useMemo(() => [springs.caret, springs.label, springs.scroll], [springs])

  const render = useCallback(() => {
    const labelEl = labelRef.current
    if (labelEl) {
      const p = springs.label.x
      if (compact) {
        labelEl.style.transform = `translateX(${(10 * p).toFixed(2)}px)`
        labelEl.style.opacity = Math.min(Math.max(1 - p, 0), 1).toFixed(3)
      } else {
        labelEl.style.transform = `translateY(${(-11 * p).toFixed(2)}px) scale(${(1 - 0.22 * p).toFixed(4)})`
      }
    }
    if (layerRef.current) layerRef.current.style.transform = `translateX(${(-springs.scroll.x).toFixed(2)}px)`
    if (caretRef.current) {
      const stretch = Math.min(Math.abs(springs.caret.v) / 900, 2.5)
      caretRef.current.style.transform = `translateX(${(springs.caret.x - springs.scroll.x).toFixed(2)}px) scaleX(${(1 + stretch * 4).toFixed(3)})`
    }
  }, [compact, springs])
  const kick = useSpringLoop(all, render)

  const moveCaret = useCallback(() => {
    const input = inputRef.current
    if (!input) return
    const index = input.selectionEnd ?? input.value.length
    const live = glyphs.filter((g) => g.state !== 'out')
    const at = live[index]
    const lastLive = live[live.length - 1]
    let x = 0
    if (at) x = glyphEls.current.get(at.id)?.offsetLeft ?? 0
    else if (lastLive) {
      const el = glyphEls.current.get(lastLive.id)
      x = el ? el.offsetLeft + el.offsetWidth : 0
    }
    springs.caret.to(x)
    springs.scroll.to(input.scrollLeft)
    setIdle(false)
    kick()
  }, [glyphs, kick, springs])

  const sync = useCallback(() => {
    const input = inputRef.current
    if (!input) return
    const next = input.value
    if (next === prev.current) return
    const { start, removed, inserted } = diff(prev.current, next)
    prev.current = next
    const quiet = composing.current
    setGlyphs((current) => {
      const live = current.filter((g) => g.state !== 'out')
      const gone = quiet
        ? []
        : live.slice(start, start + removed).map<Glyph>((g) => ({
            ...g,
            state: 'out',
            left: glyphEls.current.get(g.id)?.offsetLeft ?? 0,
          }))
      const fresh = Array.from(inserted, (char, i): Glyph => {
        const glyph: Glyph = {
          id: nextId(),
          char,
          state: quiet ? 'static' : 'in',
          delay: Math.min(i, 30) * 18,
        }
        if (quiet) composedIds.current.add(glyph.id)
        return glyph
      })
      for (const g of gone)
        window.setTimeout(() => setGlyphs((list) => list.filter((x) => x.id !== g.id)), 360)
      return [...live.slice(0, start), ...fresh, ...live.slice(start + removed), ...gone]
    })
  }, [])

  const endComposition = useCallback(() => {
    composing.current = false
    sync()
    const landed = composedIds.current
    composedIds.current = new Set()
    setGlyphs((list) =>
      list.map((g) => (landed.has(g.id) ? { ...g, id: nextId(), state: 'in', delay: 0 } : g)),
    )
  }, [sync])

  useEffect(() => {
    sync()
    springs.label.snap((inputRef.current?.value.length ?? 0) > 0 ? 1 : 0)
    render()
  }, [render, springs, sync])

  const { value } = props
  useEffect(() => {
    if (typeof value === 'string') sync()
  }, [value, sync])

  useLayoutEffect(() => {
    moveCaret()
  }, [glyphs, moveCaret])

  useEffect(() => {
    if (!error) return
    setGlyphs((list) =>
      list.map((g, i) => (g.state === 'out' ? g : { ...g, id: nextId(), state: 'nope', delay: i * 14 })),
    )
  }, [error])

  useEffect(() => {
    if (idle) return
    const timer = window.setTimeout(() => setIdle(true), 500)
    return () => window.clearTimeout(timer)
  }, [idle, glyphs])

  const typed = glyphs.some((g) => g.state !== 'out')
  const floated = compact ? typed : focused || typed
  useEffect(() => {
    springs.label.to(floated ? 1 : 0)
    kick()
  }, [floated, kick, springs])

  const messageId = `${id}-msg`
  const message = error ?? hint

  return (
    <div className={cn('grid gap-1.5', className)}>
      <div
        className={cn(
          'relative border bg-background transition-[border-color,box-shadow] duration-200',
          compact ? 'h-9 rounded-full' : 'h-14 rounded-lg',
          focused && 'border-primary ring-3 ring-primary/15',
          error && 'border-danger ring-danger/15',
        )}
      >
        <label
          ref={labelRef}
          htmlFor={id}
          className={cn(
            'pointer-events-none absolute left-4 origin-left font-medium text-muted transition-colors',
            compact ? 'top-[7px] text-sm' : 'top-4 text-[15px]',
            floated && !compact && 'font-bold',
            focused && 'text-primary',
            error && 'text-danger',
          )}
        >
          {label}
        </label>
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute left-4 h-7 overflow-hidden',
            compact ? 'top-[3px]' : 'top-[22px]',
            trailing ? 'right-12' : 'right-4',
          )}
        >
          <div ref={layerRef} className="relative h-7 text-[15px] leading-7 whitespace-pre text-foreground">
            {glyphs.map((g) => (
              <span
                key={g.id}
                ref={(el) => {
                  if (el) glyphEls.current.set(g.id, el)
                  else glyphEls.current.delete(g.id)
                }}
                className={GLYPH_CLASS[g.state]}
                style={{ ['--d' as string]: `${g.delay}ms`, ...(g.state === 'out' ? { left: g.left } : {}) }}
              >
                {g.char}
              </span>
            ))}
          </div>
          <span
            ref={caretRef}
            className={cn(
              'absolute top-1 left-0 h-5 w-0.5 origin-left rounded-full bg-primary',
              focused ? 'opacity-100' : 'opacity-0',
              focused && idle && 'm-caret-idle',
            )}
          />
        </div>
        {trailing ? (
          <span className="pointer-events-none absolute inset-y-0 right-3 z-10 flex items-center">
            {trailing}
          </span>
        ) : null}
        <input
          {...props}
          ref={inputRef}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={message ? messageId : undefined}
          className={cn(
            'absolute inset-0 size-full bg-transparent pl-4 text-[15px] leading-7 text-transparent caret-transparent outline-none selection:bg-primary/20',
            compact ? 'rounded-full py-[3px]' : 'rounded-lg pt-[22px] pb-[4px]',
            trailing ? 'pr-12' : 'pr-4',
          )}
          onChange={(event) => {
            onChange?.(event)
            sync()
          }}
          onInput={sync}
          onCompositionStart={() => {
            composing.current = true
            composedIds.current = new Set()
          }}
          onCompositionEnd={endComposition}
          onFocus={(event) => {
            setFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setFocused(false)
            onBlur?.(event)
          }}
          onSelect={moveCaret}
          onKeyUp={moveCaret}
          onClick={moveCaret}
        />
      </div>
      {message ? (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={cn('text-xs', error ? 'text-danger' : 'text-muted')}
        >
          {message}
        </p>
      ) : null}
    </div>
  )
}
