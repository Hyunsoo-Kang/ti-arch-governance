'use client'

import { ArrowLeft, ArrowRight, Rows3, SquareStack } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { cn } from '@/shared/lib/cn'
import { prefersReducedMotion } from '@/shared/ui/motion/spring'

export interface PagerPage {
  id: string
  title: string
  count?: number
  content: ReactNode
}

/**
 * 결과 구역을 한 쪽씩(047): 왼쪽 목차에서 고르면 그 구역만 보여 긴 스크롤 없이 한 화면에 읽는다.
 * "모두 펼치기"로 예전처럼 이어 읽을 수도 있다. 닫힌 쪽도 그려 두어(hidden) 주장 바로가기·찾기가 그대로 된다.
 */
export function SectionPager({ pages, tone }: { pages: readonly PagerPage[]; tone: string }) {
  const t = useTranslations('advisor.pager')
  const base = useId()
  const [active, setActive] = useState(0)
  const [dir, setDir] = useState(1)
  const [all, setAll] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const markRef = useRef<HTMLSpanElement>(null)
  const current = Math.min(active, Math.max(0, pages.length - 1))

  // 고른 목차 칸으로 바탕이 미끄러진다(넓은 화면은 세로, 좁은 화면은 가로)
  useLayoutEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    const mark = markRef.current
    if (!el || !mark) return
    mark.style.width = `${el.offsetWidth}px`
    mark.style.height = `${el.offsetHeight}px`
    mark.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [current, all, pages.length])

  if (pages.length === 0) return null

  const go = (next: number) => {
    const to = (next + pages.length) % pages.length
    setDir(to >= current ? 1 : -1)
    setActive(to)
    // 아래까지 읽다 넘기면 새 쪽의 처음으로 올린다
    const top = rootRef.current?.getBoundingClientRect().top ?? 0
    if (top < 0)
      rootRef.current?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      })
  }
  const onKey = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (step === undefined && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const to = event.key === 'Home' ? 0 : event.key === 'End' ? pages.length - 1 : current + (step ?? 0)
    go(to)
    requestAnimationFrame(() =>
      document.getElementById(`${base}-tab-${(to + pages.length) % pages.length}`)?.focus(),
    )
  }
  const prev = pages[current - 1]
  const next = pages[current + 1]

  return (
    <div
      ref={rootRef}
      className="grid scroll-mt-24 gap-5 xl:grid-cols-[11.5rem_minmax(0,1fr)] xl:items-start"
      style={{ '--page-dx': `${dir * 18}px` } as CSSProperties}
    >
      <nav aria-label={t('label')} className="flex min-w-0 flex-col gap-2 xl:sticky xl:top-20">
        <div
          ref={listRef}
          role="tablist"
          aria-orientation="vertical"
          className={cn(
            'relative flex gap-0.5 overflow-x-auto [scrollbar-width:none] xl:flex-col xl:overflow-visible',
            all && 'opacity-60',
          )}
        >
          <span
            ref={markRef}
            aria-hidden
            className={cn(
              'absolute top-0 left-0 rounded-lg bg-surface shadow-card transition-[transform,width,height] duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none',
              all && 'invisible',
            )}
          />
          {pages.map((page, i) => {
            const selected = !all && i === current
            return (
              <button
                key={page.id}
                id={`${base}-tab-${i}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`${base}-panel-${i}`}
                tabIndex={i === current ? 0 : -1}
                onClick={() => {
                  if (all) {
                    document.getElementById(`${base}-panel-${i}`)?.scrollIntoView({
                      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                      block: 'start',
                    })
                    return
                  }
                  go(i)
                }}
                onKeyDown={onKey}
                className={cn(
                  'relative flex shrink-0 items-baseline gap-2 rounded-lg px-3 py-2 text-left text-sm font-bold whitespace-nowrap transition-colors xl:whitespace-normal',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--primary)]',
                  selected ? 'text-brand' : 'text-muted hover:text-foreground',
                )}
              >
                <span className={cn('font-mono text-[11px] font-black', selected ? tone : 'text-muted/70')}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="min-w-0 flex-1 leading-snug">{page.title}</span>
                {page.count !== undefined ? (
                  <span className="font-mono text-[11px] text-muted tabular-nums">{page.count}</span>
                ) : null}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          aria-pressed={all}
          className="inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs font-bold text-muted transition-colors hover:bg-surface hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          {all ? (
            <SquareStack aria-hidden className="size-3.5" />
          ) : (
            <Rows3 aria-hidden className="size-3.5" />
          )}
          {all ? t('paged') : t('all')}
        </button>
      </nav>

      <div className={cn('flex min-w-0 flex-col', all ? 'gap-10' : 'gap-6')}>
        {pages.map((page, i) => (
          <div
            key={page.id}
            id={`${base}-panel-${i}`}
            role="tabpanel"
            aria-labelledby={`${base}-tab-${i}`}
            hidden={!all && i !== current}
            className={cn('min-w-0 scroll-mt-24', !all && 'm-page-in')}
          >
            {page.content}
          </div>
        ))}
        {all ? null : (
          <div className="flex items-center gap-2 border-t pt-4">
            {prev ? (
              <button
                type="button"
                onClick={() => go(current - 1)}
                className="group inline-flex min-w-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-muted transition-colors hover:bg-surface hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <ArrowLeft
                  aria-hidden
                  className="size-4 shrink-0 transition-transform group-hover:-translate-x-0.5"
                />
                <span className="truncate">{prev.title}</span>
              </button>
            ) : null}
            <span className="mx-auto font-mono text-xs text-muted tabular-nums">
              {t('position', { n: current + 1, total: pages.length })}
            </span>
            {next ? (
              <button
                type="button"
                onClick={() => go(current + 1)}
                className="group inline-flex min-w-0 items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-bold text-foreground shadow-card transition-colors hover:text-brand focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <span className="truncate">{t('next', { title: next.title })}</span>
                <ArrowRight
                  aria-hidden
                  className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                />
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
