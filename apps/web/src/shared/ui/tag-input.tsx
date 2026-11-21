'use client'

import { useQuery } from '@tanstack/react-query'
import { Hash, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useId, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from './motion/springy-input'

const DEBOUNCE_MS = 150
const MAX_TAGS = 30

export function normalizeTag(raw: string): string {
  return raw.normalize('NFC').trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ').toLowerCase()
}

export function TagInput({
  value,
  onChange,
  label,
}: {
  value: readonly string[]
  onChange: (tags: string[]) => void
  label?: string
}) {
  const t = useTranslations('tagInput')
  const listId = useId()
  const [text, setText] = useState('')
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    const id = window.setTimeout(() => setTerm(normalizeTag(text)), DEBOUNCE_MS)
    return () => window.clearTimeout(id)
  }, [text])

  const suggest = useQuery({
    queryKey: ['tag-suggest', term],
    enabled: term.length > 0,
    queryFn: () => unwrap(api.GET('/api/v1/tags/suggest', { params: { query: { q: term } } })),
  })

  const typed = normalizeTag(text)
  const existing = (suggest.data ?? []).map((s) => s.name).filter((name) => !value.includes(name))
  const options = [
    ...existing.map((name) => ({ name, isNew: false })),
    ...(typed && !existing.includes(typed) && !value.includes(typed) ? [{ name: typed, isNew: true }] : []),
  ]
  const open = focused && typed.length > 0 && options.length > 0

  useEffect(() => setActive(0), [term])

  function add(name: string) {
    if (!name || value.includes(name) || value.length >= MAX_TAGS) return
    onChange([...value, name])
    setText('')
  }

  return (
    <div className="grid gap-2">
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((name) => (
            <li
              key={name}
              className="m-value-roll inline-flex h-8 items-center gap-1 rounded-full bg-primary/10 pr-1 pl-3 text-xs font-bold text-brand"
            >
              <Hash aria-hidden className="size-3 text-link" />
              {name}
              <button
                type="button"
                aria-label={t('remove', { name })}
                onClick={() => onChange(value.filter((v) => v !== name))}
                className="grid size-6 place-items-center rounded-full text-muted hover:bg-primary/15 hover:text-foreground"
              >
                <X aria-hidden className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative">
        <SpringyInput
          size="sm"
          label={label ?? t('label')}
          value={text}
          maxLength={50}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? `${listId}-${active}` : undefined}
          hint={t('hint')}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActive((i) => Math.min(i + 1, options.length - 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActive((i) => Math.max(i - 1, 0))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              const option = options[active]
              if (option) add(option.name)
            } else if (event.key === 'Backspace' && !text && value.length > 0) {
              onChange(value.slice(0, -1))
            }
          }}
        />
        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={t('suggestions')}
            className="m-menu-in absolute inset-x-0 top-11 z-20 grid gap-0.5 rounded-2xl border bg-background p-1.5 shadow-card"
          >
            {options.map((option, i) => (
              <li
                key={`${option.isNew ? 'new' : 'tag'}:${option.name}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(event) => {
                  event.preventDefault()
                  add(option.name)
                }}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm',
                  i === active ? 'bg-primary/10' : 'hover:bg-surface-2/60',
                  option.isNew ? 'border-t font-bold text-link' : 'text-foreground',
                )}
              >
                {option.isNew ? (
                  <>
                    <Plus aria-hidden className="size-3.5" />
                    {t('create', { name: option.name })}
                  </>
                ) : (
                  <>
                    <Hash aria-hidden className="size-3.5 text-muted" />
                    {option.name}
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}
