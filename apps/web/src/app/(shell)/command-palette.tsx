'use client'

import { useQuery } from '@tanstack/react-query'
import { CornerDownLeft, FileText, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { StatusBadge, type VersionStatus } from '@/shared/ui/status-badge'
import { NAV_ICONS } from './nav-icons'
import type { NavItem } from './nav-items'
import { useOverHero } from './topbar-frame'

const DEBOUNCE_MS = 150
const ROW = 52
const MAX_ROWS = 7
const HEAD = 80
const FOOT = 40
const PANEL_W = 480
const SPRING = 'cubic-bezier(0.34, 1.25, 0.64, 1)'

interface Entry {
  key: string
  href: string
  label: string
  hint: string
  icon: NavItem['icon'] | null
  status?: VersionStatus
}

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), DEBOUNCE_MS)
    return () => window.clearTimeout(id)
  }, [value])
  return debounced
}

export function CommandPalette({ screens }: { screens: NavItem[] }) {
  const t = useTranslations('palette')
  const router = useRouter()
  const over = useOverHero()
  const pillRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [anchor, setAnchor] = useState<{ top: number; right: number; width: number; height: number } | null>(
    null,
  )
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const term = useDebounced(q.trim())

  const show = useCallback(() => {
    const rect = pillRef.current?.getBoundingClientRect()
    if (!rect) return
    setAnchor({
      top: rect.top,
      right: window.innerWidth - rect.right,
      width: rect.width,
      height: rect.height,
    })
    setOpen(true)
  }, [])

  const hide = useCallback(() => {
    setExpanded(false)
    window.setTimeout(() => {
      setOpen(false)
      setQ('')
      pillRef.current?.focus()
    }, 220)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (open) hide()
        else show()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hide, open, show])

  useLayoutEffect(() => {
    if (!open) return
    const id = window.requestAnimationFrame(() => setExpanded(true))
    return () => window.cancelAnimationFrame(id)
  }, [open])

  const search = useQuery({
    queryKey: ['search', term],
    enabled: open && term.length > 0,
    queryFn: () => unwrap(api.GET('/api/v1/search', { params: { query: { q: term } } })),
  })

  const needle = q.trim().toLowerCase()
  const screenEntries = useMemo<(Entry & { visible: boolean })[]>(
    () =>
      screens.map((s) => ({
        key: `s:${s.href}`,
        href: s.href,
        label: s.label,
        hint: t('screen'),
        icon: s.icon,
        visible: !needle || s.label.toLowerCase().includes(needle),
      })),
    [needle, screens, t],
  )
  const hits = useMemo<Entry[]>(
    () =>
      term
        ? (search.data ?? []).map((h) => ({
            key: `a:${h.code}`,
            href: h.href,
            label: h.title,
            hint: h.code,
            icon: null,
            status: h.status,
          }))
        : [],
    [search.data, term],
  )
  const visible = useMemo(() => [...screenEntries.filter((e) => e.visible), ...hits], [hits, screenEntries])
  const rows = Math.min(Math.max(visible.length, 1), MAX_ROWS)
  const offset = Math.max(0, active - MAX_ROWS + 1)

  useEffect(() => setActive(0), [q])

  function go(entry: Entry | undefined) {
    if (!entry) return
    hide()
    router.push(entry.href)
  }

  const position = (key: string) => visible.findIndex((e) => e.key === key)

  const renderRow = (entry: Entry, index: number) => {
    const Icon = entry.icon ? NAV_ICONS[entry.icon] : FileText
    const shown = index >= 0
    const selected = shown && index === active
    return (
      <li
        key={entry.key}
        id={shown ? `palette-${index}` : undefined}
        role={shown ? 'option' : undefined}
        aria-selected={shown ? selected : undefined}
        aria-hidden={!shown}
        onMouseEnter={() => shown && setActive(index)}
        onMouseDown={(event) => {
          event.preventDefault()
          if (shown) go(entry)
        }}
        className={cn(
          'absolute inset-x-2 top-0 flex cursor-pointer items-center gap-3 rounded-xl px-3',
          !shown && 'pointer-events-none',
        )}
        style={{
          height: ROW - 4,
          transform: `translateY(${(shown ? index : Math.max(visible.length, 0)) * ROW}px) scale(${shown ? 1 : 0.96})`,
          opacity: shown ? 1 : 0,
          transition: `transform 380ms ${SPRING}, opacity 200ms ease`,
        }}
      >
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-lg transition-colors',
            selected ? 'bg-primary text-white' : 'bg-surface-2 text-muted',
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-foreground">{entry.label}</span>
          <span className="block truncate font-mono text-[11px] text-muted">{entry.hint}</span>
        </span>
        {entry.status ? <StatusBadge status={entry.status} /> : null}
        <CornerDownLeft
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-primary transition-opacity',
            selected ? 'opacity-100' : 'opacity-0',
          )}
        />
      </li>
    )
  }

  const panelWidth = typeof window === 'undefined' ? PANEL_W : Math.min(PANEL_W, window.innerWidth - 32)
  const panelHeight = HEAD + rows * ROW + 8 + FOOT

  return (
    <>
      <button
        ref={pillRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={show}
        className={cn(
          'app-no-drag flex h-10 items-center gap-2 rounded-full border pr-2 pl-3.5 text-sm transition-[color,background-color,opacity] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          open && 'opacity-0',
          over
            ? 'border-white/25 bg-white/10 text-white/85 backdrop-blur hover:bg-white/20'
            : 'bg-surface text-muted hover:border-muted hover:text-foreground',
        )}
      >
        <Search aria-hidden className="size-4" />
        <span className="hidden md:inline">{t('trigger')}</span>
        <kbd
          className={cn(
            'hidden rounded-md px-1.5 py-0.5 font-sans text-[11px] font-bold md:inline',
            over ? 'bg-white/15 text-white' : 'bg-surface-2 text-muted',
          )}
        >
          ⌘K
        </kbd>
      </button>
      {open && anchor
        ? createPortal(
            <>
              <div
                aria-hidden
                onMouseDown={hide}
                className={cn(
                  'fixed inset-0 z-40 bg-navy/25 backdrop-blur-[2px] transition-opacity duration-300',
                  expanded ? 'opacity-100' : 'opacity-0',
                )}
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label={t('title')}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    hide()
                  } else if (event.key === 'ArrowDown') {
                    event.preventDefault()
                    setActive((i) => Math.min(i + 1, visible.length - 1))
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault()
                    setActive((i) => Math.max(i - 1, 0))
                  } else if (event.key === 'Enter') {
                    event.preventDefault()
                    go(visible[active])
                  }
                }}
                className="fixed z-50 overflow-hidden border bg-background shadow-[0_30px_80px_-20px_rgb(5_20_105/0.45)]"
                style={{
                  top: anchor.top,
                  right: anchor.right,
                  width: expanded ? panelWidth : anchor.width,
                  height: expanded ? panelHeight : anchor.height,
                  borderRadius: expanded ? 24 : anchor.height / 2,
                  transition: `width 420ms ${SPRING}, height 420ms ${SPRING}, border-radius 300ms ease`,
                }}
              >
                <div
                  className="transition-opacity duration-200"
                  style={{
                    width: panelWidth,
                    opacity: expanded ? 1 : 0,
                    transitionDelay: expanded ? '90ms' : '0ms',
                  }}
                >
                  <div className="p-3">
                    <SpringyInput
                      label={t('trigger')}
                      type="text"
                      inputMode="search"
                      autoComplete="off"
                      autoFocus
                      value={q}
                      maxLength={100}
                      role="combobox"
                      aria-expanded
                      aria-controls="palette-results"
                      aria-activedescendant={visible[active] ? `palette-${active}` : undefined}
                      trailing={<Search aria-hidden className="size-4 text-muted" />}
                      onChange={(event) => setQ(event.target.value)}
                    />
                  </div>
                  <div className="relative overflow-hidden" style={{ height: rows * ROW + 8 }}>
                    <div
                      className="absolute inset-x-0 top-0"
                      style={{
                        transform: `translateY(${-offset * ROW}px)`,
                        transition: `transform 320ms ${SPRING}`,
                      }}
                    >
                      <span
                        aria-hidden
                        className="absolute inset-x-2 top-0 rounded-xl bg-primary/10"
                        style={{
                          height: ROW - 4,
                          transform: `translateY(${active * ROW}px)`,
                          opacity: visible.length > 0 ? 1 : 0,
                          transition: `transform 320ms ${SPRING}, opacity 150ms ease`,
                        }}
                      />
                      <ul id="palette-results" role="listbox" aria-label={t('results')} className="relative">
                        {screenEntries.map((entry) => renderRow(entry, position(entry.key)))}
                        {hits.map((entry) => renderRow(entry, position(entry.key)))}
                      </ul>
                    </div>
                    {visible.length === 0 ? (
                      <p className="absolute inset-x-0 top-3 text-center text-sm text-muted">
                        {search.isFetching ? t('searching') : t('empty')}
                      </p>
                    ) : null}
                  </div>
                  <div
                    className="flex items-center gap-4 border-t bg-surface px-4 text-[11px] text-muted"
                    style={{ height: FOOT }}
                  >
                    <span>
                      <kbd className="font-sans font-bold">↑↓</kbd> {t('move')}
                    </span>
                    <span>
                      <kbd className="font-sans font-bold">Enter</kbd> {t('open')}
                    </span>
                    <span>
                      <kbd className="font-sans font-bold">Esc</kbd> {t('close')}
                    </span>
                  </div>
                </div>
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  )
}
