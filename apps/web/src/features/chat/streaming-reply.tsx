'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { prefersReducedMotion, type Spring, spring, useSpringLoop } from '@/shared/ui/motion/spring'
import { GooDots } from '@/shared/ui/motion/goo-dots'
import { stripTokens, streamWords } from './stream-text'

/** designbookmark "Streaming reply" tokens: 말풍선 크기 260·26, 단어 340·26, 단어 간격 70ms. 생각 중 알약은 "Goo thinking"(64×40) */
const SIZE = [260, 26] as const
const WORD = [340, 26] as const
const WORD_GAP_MS = 70
const PAD_X = 14
const PAD_Y = 9
/** 생각 중 알약: Goo thinking(64×40)을 3/4로 줄여 대화 글자 크기에 맞춘다 */
const PILL_SCALE = 0.75
const PILL_W = 64 * PILL_SCALE
const PILL_H = 40 * PILL_SCALE

interface Labels {
  thinking: string
  checking: string
  opinion: string
}

/**
 * 흘러나오는 답(designbookmark "Streaming reply"를 새로 구현, 008 contracts/ui-motion.md).
 * 말풍선은 작은 "생각 중" 알약으로 열리고, 단어가 하나씩 떠오르며 또렷해질 때마다 너비·높이 스프링으로 한 줄씩 자란다.
 * 글 조각이 한꺼번에 와도 단어는 70ms 간격으로 드러난다. 인용 토큰은 "확인 중" 칩으로 보인다.
 * 화면 낭독기에는 다 드러난 뒤 한 번만 읽힌다.
 */
export function StreamingReply({
  text,
  done,
  labels,
  onRevealed,
  className,
}: {
  text: string
  done: boolean
  labels: Labels
  /** 마지막 단어까지 드러나면 한 번 부른다(검증된 답으로 바꿀 때) */
  onRevealed?: () => void
  className?: string
}) {
  const { lines, complete } = streamWords(text, done)
  const [shown, setShown] = useState(0)
  // 첫 단어가 오면 점이 한 방울로 모여 가라앉고(Goo thinking), 그 뒤 말풍선이 열리며 단어가 흐른다
  const [opened, setOpened] = useState(false)
  const merging = complete > 0
  const reduce = useRef(false)

  // 드러낼 단어를 70ms마다 하나씩 늘린다(움직임 줄이기면 바로 모두)
  useEffect(() => {
    reduce.current = prefersReducedMotion()
    if (!opened || shown >= complete) return
    if (reduce.current) {
      setShown(complete)
      return
    }
    const timer = setTimeout(() => setShown((n) => Math.min(complete, n + 1)), WORD_GAP_MS)
    return () => clearTimeout(timer)
  }, [shown, complete, opened])

  const revealed = done && (complete === 0 || (opened && shown >= complete))
  const notified = useRef(false)
  useEffect(() => {
    if (revealed && !notified.current) {
      notified.current = true
      onRevealed?.()
    }
  }, [revealed, onRevealed])

  // ── 스프링: 말풍선 너비·높이, "생각 중", 단어별 ──
  const bubbleRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const wordEls = useRef(new Map<number, HTMLElement>())
  const [springs] = useState(() => ({
    w: spring(0, ...SIZE),
    h: spring(PILL_H, ...SIZE),
    words: new Map<number, Spring>(),
  }))
  const [list] = useState<Spring[]>(() => [springs.w, springs.h])
  const full = useRef(0)

  const render = useCallback(() => {
    const bubble = bubbleRef.current
    if (bubble) {
      bubble.style.width = `${Math.max(0, springs.w.x).toFixed(2)}px`
      bubble.style.height = `${Math.max(0, springs.h.x).toFixed(2)}px`
    }
    for (const [i, s] of springs.words) {
      const el = wordEls.current.get(i)
      if (!el) continue
      const v = clamp01(s.x)
      el.style.opacity = v.toFixed(3)
      el.style.transform = `translateY(${((1 - s.x) * 6).toFixed(2)}px)`
      el.style.filter = v < 0.98 ? `blur(${((1 - v) * 4).toFixed(2)}px)` : 'none'
    }
  }, [springs])
  const kick = useSpringLoop(list, render)

  // 처음 크기: 생각 중 알약
  useLayoutEffect(() => {
    springs.w.snap(PILL_W)
    render()
  }, [springs, render])

  // 점이 가라앉으면 알약이 말풍선 너비로 펴진다
  useLayoutEffect(() => {
    if (!opened) return
    springs.w.to(full.current)
    kick()
  }, [opened, springs, kick])

  useLayoutEffect(() => {
    if (shown === 0) return
    for (let i = 0; i < shown; i++) {
      if (springs.words.has(i)) continue
      const s = spring(0, ...WORD).to(1)
      if (reduce.current) s.snap(1)
      springs.words.set(i, s)
      list.push(s)
    }
    kick()
  }, [shown, springs, list, kick])

  // 말풍선이 들어갈 너비를 재고, 내용 높이를 따라 자란다
  useLayoutEffect(() => {
    const bubble = bubbleRef.current
    const inner = innerRef.current
    if (!bubble?.parentElement || !inner) return
    const measure = () => {
      full.current = bubble.parentElement?.clientWidth ?? 0
      inner.style.width = `${Math.max(0, full.current - PAD_X * 2)}px`
      if (springs.w.t > PILL_W) springs.w.to(full.current)
      springs.h.to(springs.words.size > 0 ? Math.max(PILL_H, inner.offsetHeight + PAD_Y * 2) : PILL_H)
      kick()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bubble.parentElement)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [springs, kick])

  const word = (w: { i: number; text: string; kind: string }) => {
    if (w.i >= shown) return null
    const ref = (el: HTMLElement | null) => {
      if (el) wordEls.current.set(w.i, el)
      else wordEls.current.delete(w.i)
    }
    const style = { opacity: 0 }
    if (w.kind === 'ref')
      return (
        <span
          key={w.i}
          ref={ref}
          style={style}
          title={`${labels.checking} · ${w.text}`}
          className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-dashed px-1.5 align-[1px] font-mono text-[11px] leading-5 text-muted will-change-transform"
        >
          <span
            aria-hidden
            className="size-1.5 animate-pulse rounded-full bg-primary/60 motion-reduce:animate-none"
          />
          {w.text}
        </span>
      )
    if (w.kind === 'opinion')
      return (
        <span
          key={w.i}
          ref={ref}
          style={style}
          className="mx-0.5 inline-block rounded-md bg-surface-2 px-1.5 align-[1px] text-[11px] leading-5 font-bold text-muted will-change-transform"
        >
          {labels.opinion}
        </span>
      )
    return (
      <span key={w.i} ref={ref} style={style} className="inline-block will-change-transform">
        {w.text}
      </span>
    )
  }

  return (
    <div className={cn('relative w-full', className)}>
      {opened ? null : (
        <span
          aria-hidden
          className={cn(
            'm-shine pointer-events-none absolute top-0 text-xs leading-[30px] font-semibold whitespace-nowrap transition-opacity duration-300',
            merging ? 'opacity-0' : 'opacity-100',
          )}
          style={{ left: PILL_W + 10 }}
        >
          {labels.thinking}
        </span>
      )}
      <div
        ref={bubbleRef}
        aria-hidden
        className="relative overflow-hidden rounded-[20px] rounded-tl-md bg-surface-2/70 text-foreground will-change-[width,height]"
        style={{ height: PILL_H, width: PILL_W }}
      >
        {opened ? null : (
          <span className="absolute inset-0 origin-top-left" style={{ transform: `scale(${PILL_SCALE})` }}>
            <GooDots merging={merging} onMerged={() => setOpened(true)} />
          </span>
        )}
        <div
          ref={innerRef}
          className="absolute top-[9px] left-[14px] flex flex-col gap-1.5 text-sm leading-[22px]"
        >
          {lines.map((line) => {
            const words = line.words.filter((w) => w.i < shown)
            if (words.length === 0) return null
            return (
              <p
                key={line.key}
                className={cn(
                  'm-0 flex flex-wrap items-baseline gap-x-[0.3em]',
                  line.kind === 'heading' && 'font-black text-brand',
                  line.kind === 'quote' && 'rounded-md bg-background/60 px-2 text-muted',
                  line.kind === 'code' && 'font-mono text-xs',
                )}
                style={
                  line.kind === 'list_item' ? { paddingLeft: `${line.depth * 1.25 + 1.1}rem` } : undefined
                }
              >
                {line.marker ? (
                  <span
                    className="-ml-[1.1rem] w-[1.1rem] shrink-0 text-muted tabular-nums"
                    style={{ marginLeft: '-1.1rem' }}
                  >
                    {line.marker}
                  </span>
                ) : null}
                {words.map(word)}
              </p>
            )
          })}
        </div>
      </div>
      {!opened && !done ? <span className="sr-only">{labels.thinking}</span> : null}
      <p aria-live="polite" className="sr-only">
        {revealed ? stripTokens(text) : ''}
      </p>
    </div>
  )
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
