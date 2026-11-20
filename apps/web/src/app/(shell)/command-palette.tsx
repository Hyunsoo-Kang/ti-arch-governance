'use client'

import { useQuery } from '@tanstack/react-query'
import { CornerDownLeft, FileText, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { StatusBadge, type VersionStatus } from '@/shared/ui/status-badge'
import { NAV_ICONS } from './nav-icons'
import type { NavItem } from './nav-items'
import { useOverHero } from './topbar-frame'

const DEBOUNCE_MS = 150

interface Entry {
  key: string
  href: string
  label: string
  hint: string
  kind: 'screen' | 'artifact'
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
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const term = useDebounced(q.trim())

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const search = useQuery({
    queryKey: ['search', term],
    enabled: open && term.length > 0,
    queryFn: () => unwrap(api.GET('/api/v1/search', { params: { query: { q: term } } })),
  })

  const entries = useMemo<Entry[]>(() => {
    const needle = q.trim().toLowerCase()
    const screenEntries = screens
      .filter((s) => !needle || s.label.toLowerCase().includes(needle))
      .map((s) => ({
        key: `s:${s.href}`,
        href: s.href,
        label: s.label,
        hint: t('screen'),
        kind: 'screen' as const,
        icon: s.icon,
      }))
    const hits = term
      ? (search.data ?? []).map((h) => ({
          key: `a:${h.code}`,
          href: h.href,
          label: h.title,
          hint: h.code,
          kind: 'artifact' as const,
          icon: null,
          status: h.status,
        }))
      : []
    return [...screenEntries, ...hits]
  }, [q, screens, search.data, t, term])

  useEffect(() => setActive(0), [q])

  function go(entry: Entry | undefined) {
    if (!entry) return
    setOpen(false)
    router.push(entry.href)
  }

  function close(next: boolean) {
    setOpen(next)
    if (!next) setQ('')
  }

  const screenRows = entries.filter((e) => e.kind === 'screen')
  const artifactRows = entries.filter((e) => e.kind === 'artifact')
  const indexOf = (entry: Entry) => entries.indexOf(entry)

  const row = (entry: Entry) => {
    const Icon = entry.icon ? NAV_ICONS[entry.icon] : FileText
    const selected = indexOf(entry) === active
    return (
      <li
        key={entry.key}
        id={`palette-${indexOf(entry)}`}
        role="option"
        aria-selected={selected}
        onMouseEnter={() => setActive(indexOf(entry))}
        onMouseDown={(event) => {
          event.preventDefault()
          go(entry)
        }}
        className={cn(
          'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
          selected ? 'bg-primary/10' : 'hover:bg-surface-2/60',
        )}
      >
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-lg',
            selected ? 'bg-primary text-white' : 'bg-surface-2 text-muted',
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-foreground">{entry.label}</span>
          <span className="block truncate font-mono text-xs text-muted">{entry.hint}</span>
        </span>
        {entry.status ? <StatusBadge status={entry.status} /> : null}
        {selected ? <CornerDownLeft aria-hidden className="size-4 shrink-0 text-primary" /> : null}
      </li>
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={close}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={cn(
            'app-no-drag flex h-10 items-center gap-2 rounded-full border pr-2 pl-3.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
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
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/40 backdrop-blur-[3px]" />
        <Dialog.Content
          className="m-menu-in fixed top-[12vh] left-1/2 z-50 w-[calc(100%-32px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-3xl border bg-background shadow-[0_30px_80px_-20px_rgb(5_20_105/0.45)] focus:outline-none"
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActive((i) => Math.min(i + 1, entries.length - 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActive((i) => Math.max(i - 1, 0))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              go(entries[active])
            }
          }}
        >
          <Dialog.Title className="sr-only">{t('title')}</Dialog.Title>
          <Dialog.Description className="sr-only">{t('description')}</Dialog.Description>
          <div className="border-b p-3">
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
              aria-activedescendant={entries[active] ? `palette-${active}` : undefined}
              trailing={<Search aria-hidden className="size-4 text-muted" />}
              onChange={(event) => setQ(event.target.value)}
            />
          </div>
          <div className="max-h-[52vh] overflow-y-auto p-2">
            <ul id="palette-results" role="listbox" aria-label={t('results')} className="grid gap-0.5">
              {screenRows.length > 0 ? (
                <li
                  role="presentation"
                  className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wide text-muted"
                >
                  {t('screens')}
                </li>
              ) : null}
              {screenRows.map(row)}
              {artifactRows.length > 0 ? (
                <li
                  role="presentation"
                  className="px-3 pt-3 pb-1 text-[11px] font-bold tracking-wide text-muted"
                >
                  {t('artifacts')}
                </li>
              ) : null}
              {artifactRows.map(row)}
            </ul>
            {entries.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted">
                {search.isFetching ? t('searching') : t('empty')}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-4 border-t bg-surface px-4 py-2.5 text-[11px] text-muted">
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
