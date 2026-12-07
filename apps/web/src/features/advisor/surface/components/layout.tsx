'use client'

import {
  CircleAlert,
  FilePlus2,
  Info,
  MessageSquareHeart,
  Quote,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type CSSProperties, type KeyboardEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { claimKeysIn, type SurfaceNode, type SurfaceSection } from '../a2ui'
import { OutlineContext, useOutline, useSurface } from '../context'

const GAP = { sm: 'gap-3', md: 'gap-6', lg: 'gap-10' } as const

export function ColumnView({ node }: { node: SurfaceNode }) {
  const { render } = useSurface()
  return (
    <div className={cn('flex min-w-0 flex-col', GAP[node.component.gap ?? 'lg'])}>
      {node.children.map((child) => render(child))}
    </div>
  )
}

export function RowView({ node }: { node: SurfaceNode }) {
  const { render } = useSurface()
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col md:flex-row md:items-start [&>*]:min-w-0 md:[&>*]:flex-1',
        node.component.wrap && 'md:flex-wrap md:[&>*]:basis-80',
        GAP[node.component.gap ?? 'md'],
      )}
    >
      {node.children.map((child) => render(child))}
    </div>
  )
}

export function DividerView() {
  return <hr className="border-border" />
}

/** 구역 성격 → 우리 상태 색 토큰. 글자와 함께 쓰여 색만으로 뜻을 전하지 않는다 */
export const TONE = {
  neutral: { text: 'text-link', soft: 'border-primary/20 bg-primary/[0.03]', Icon: null },
  info: { text: 'text-link', soft: 'border-link/25 bg-link/[0.04]', Icon: Info },
  warning: {
    text: 'text-st-waiver',
    soft: 'border-st-waiver/30 bg-st-waiver/[0.05]',
    Icon: TriangleAlert,
  },
  danger: {
    text: 'text-danger',
    soft: 'border-danger/30 bg-danger/[0.04]',
    Icon: CircleAlert,
  },
} as const

/** 제목이 비었을 때 하위가 가리키는 주장의 구역으로 기본 제목을 고른다(모든 구획에 제목, FR-015) */
function defaultTitleKey(node: SurfaceNode, claimSection: (key: string) => SurfaceSection | undefined) {
  const first = claimKeysIn(node)
    .map(claimSection)
    .find((s) => s !== undefined)
  if (first) return first
  const names = new Set<string>()
  const walk = (n: SurfaceNode) => {
    names.add(n.component.component)
    n.children.forEach(walk)
  }
  walk(node)
  if (names.has('RemainingClaims')) return 'remaining'
  if (names.has('Summary') || names.has('VerifiedDial')) return 'summary'
  return 'other'
}

/** 구획 제목(비었으면 하위 주장 구역의 기본 제목) — 결과 목차도 같은 제목을 쓴다 */
export function sectionTitleOf(
  node: SurfaceNode,
  data: ReturnType<typeof useSurface>['data'],
  t: (key: string) => string,
): string {
  return (
    node.component.title?.trim() ||
    t(
      `sections.${defaultTitleKey(node, (key) => (Object.hasOwn(data.claims, key) ? data.claims[key]?.section : undefined))}`,
    )
  )
}

export function SectionView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const { render, data, sectionIndex } = useSurface()
  const outline = useOutline()
  const headingId = useId()
  const c = node.component
  const title = sectionTitleOf(node, data, t)
  const emphasis = c.emphasis ?? 'default'
  const tone = TONE[c.tone ?? 'neutral']
  const index = sectionIndex.get(node.id)
  const Heading = `h${outline.level}` as const
  const next = { level: Math.min(4, outline.level + 1) as 2 | 3 | 4, inSection: true }
  const number =
    index !== undefined ? (
      <span className={cn('font-mono text-sm', tone.text)}>{String(index + 1).padStart(2, '0')}</span>
    ) : null
  // 바깥 구획만 차례로 떠오른다(움직임 줄이기면 .m-rise가 꺼진다)
  const rise = index !== undefined ? 'm-rise' : undefined
  const style = { '--d': `${Math.min(index ?? 0, 8) * 70}ms` } as CSSProperties

  if (emphasis === 'primary') {
    return (
      <section
        aria-labelledby={headingId}
        style={style}
        className={cn('overflow-hidden rounded-2xl border bg-surface shadow-card', rise)}
      >
        <div className={cn('flex flex-col gap-4 border-b px-5 pt-5 pb-4 sm:px-6', tone.soft)}>
          <Heading id={headingId} className="flex items-baseline gap-3 text-xl font-black text-brand">
            {number}
            {tone.Icon ? <tone.Icon aria-hidden className={cn('size-5 self-center', tone.text)} /> : null}
            {title}
          </Heading>
        </div>
        <div className="px-5 py-2 sm:px-6">
          <OutlineContext.Provider value={next}>
            {node.children.map((child) => render(child))}
          </OutlineContext.Provider>
        </div>
      </section>
    )
  }

  if (emphasis === 'subtle') {
    return (
      <section aria-labelledby={headingId} style={style} className={cn('flex flex-col gap-2', rise)}>
        <Heading
          id={headingId}
          className="flex items-center gap-2 text-sm font-black tracking-wide text-muted"
        >
          {number}
          {title}
          <span aria-hidden className="h-px flex-1 bg-border" />
        </Heading>
        <div className="text-[0.95em]">
          <OutlineContext.Provider value={next}>
            {node.children.map((child) => render(child))}
          </OutlineContext.Provider>
        </div>
      </section>
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      style={style}
      className={cn(
        'flex flex-col',
        c.tone && c.tone !== 'neutral' && cn('rounded-2xl border px-5 pt-4 sm:px-6', tone.soft),
        rise,
      )}
    >
      <Heading
        id={headingId}
        className={cn(
          'flex items-baseline gap-3 border-b pb-3 font-black text-brand',
          outline.level === 2 ? 'text-lg' : 'text-base',
        )}
      >
        {number}
        {tone.Icon ? <tone.Icon aria-hidden className={cn('size-4 self-center', tone.text)} /> : null}
        {title}
      </Heading>
      <OutlineContext.Provider value={next}>
        {node.children.map((child) => render(child))}
      </OutlineContext.Provider>
    </section>
  )
}

/** 탭(2~5): 키보드 좌우로 옮기고, 밑줄이 고른 탭으로 미끄러진다 */
export function TabsView({ node }: { node: SurfaceNode }) {
  const { render } = useSurface()
  const base = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const markRef = useRef<HTMLSpanElement>(null)
  const tabs = (node.component.tabs ?? []).flatMap((tab) => {
    const child = node.children.find((n) => n.id === tab.child)
    return child ? [{ title: tab.title, child }] : []
  })
  const [active, setActive] = useState(0)

  useLayoutEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    const mark = markRef.current
    if (!el || !mark) return
    mark.style.width = `${el.offsetWidth}px`
    mark.style.transform = `translateX(${el.offsetLeft}px)`
  }, [active])

  if (tabs.length === 0) return null
  const move = (event: KeyboardEvent, step: number) => {
    event.preventDefault()
    const next = (active + step + tabs.length) % tabs.length
    setActive(next)
    document.getElementById(`${base}-tab-${next}`)?.focus()
  }
  return (
    <div className="flex flex-col gap-4">
      <div
        ref={listRef}
        role="tablist"
        className="relative flex max-w-full gap-1 overflow-x-auto border-b [scrollbar-width:none]"
      >
        <span
          ref={markRef}
          aria-hidden
          className="absolute bottom-0 left-0 h-0.5 rounded-full bg-primary transition-[transform,width] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none"
        />
        {tabs.map((tab, i) => (
          <button
            key={tab.child.id}
            id={`${base}-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls={`${base}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') move(event, 1)
              if (event.key === 'ArrowLeft') move(event, -1)
            }}
            className={cn(
              'h-10 shrink-0 px-4 text-sm font-bold whitespace-nowrap transition-colors',
              'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--primary)]',
              i === active ? 'text-brand' : 'text-muted hover:text-foreground',
            )}
          >
            {tab.title}
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div
          key={tab.child.id}
          id={`${base}-panel-${i}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${i}`}
          hidden={i !== active}
          className={i === active ? 'm-rise' : undefined}
        >
          {render(tab.child)}
        </div>
      ))}
    </div>
  )
}

const ACTION_ICON = {
  open_adr_draft: FilePlus2,
  add_ground: Quote,
  regenerate: RefreshCw,
  feedback: MessageSquareHeart,
} as const

export function ActionBarView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const { render } = useSurface()
  const buttons = node.children.filter((child) => child.component.component === 'Button')
  if (buttons.length === 0) return null
  return (
    <div role="group" aria-label={t('actions')} className="flex flex-wrap items-center gap-2 py-3">
      {buttons.map((child) => render(child))}
    </div>
  )
}

export function ButtonView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const { onAction } = useSurface()
  const event = node.component.action?.event
  if (!event || !(event.name in ACTION_ICON)) return null
  const Icon = ACTION_ICON[event.name]
  return (
    <Button
      type="button"
      size="sm"
      variant={node.component.variant === 'primary' ? 'primary' : 'outline'}
      className="rounded-full"
      onClick={() => onAction(event.name, event.context ?? {})}
    >
      <Icon aria-hidden className="size-4" />
      {node.component.label?.trim() || t(`button.${event.name}`)}
    </Button>
  )
}
