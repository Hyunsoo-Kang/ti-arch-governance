'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Plus, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import {
  type CategoryOption,
  CategoryPicker,
  subcategoriesOf,
  topCategories,
} from '@/shared/ui/category-picker'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { QueryError } from '@/shared/ui/query-error'
import { LISTBOX_STYLE } from '@/shared/ui/motion/spring-dropdown'

interface TechnologyPick {
  id: string
  name: string
  defaultCategoryId: string
  relations: Schemas['TechnologyRelationDto'][]
}

export type { CategoryOption } from '@/shared/ui/category-picker'

export function TechnologyCombobox({
  value,
  onChange,
  categories,
  disabled,
  label,
}: {
  value: { id: string; name: string } | null
  onChange: (pick: TechnologyPick) => void
  categories: CategoryOption[]
  disabled: boolean
  label: string
}) {
  const t = useTranslations('baselines.technology')
  const problem = useProblemMessage()
  const id = useId()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const firstTop = topCategories(categories)[0]
  const [category, setCategory] = useState<string>(
    firstTop ? (subcategoriesOf(categories, firstTop.id)[0]?.id ?? '') : '',
  )
  const [note, setNote] = useState<string | null>(null)
  const term = q.trim()
  const results = useQuery({ ...sharedQueries.technologySearch(term), enabled: open && term.length > 0 })
  const canCreate = useQuery(sharedQueries.me()).data?.permissions.includes('technology.create') ?? false
  const items = results.data?.items ?? []
  const exact = items.some((i) => i.name.toLowerCase() === term.toLowerCase())

  const pick = (tech: {
    id: string
    name: string
    defaultCategory: { id: string }
    relations?: Schemas['TechnologyRelationDto'][]
  }) => {
    onChange({
      id: tech.id,
      name: tech.name,
      defaultCategoryId: tech.defaultCategory.id,
      relations: tech.relations ?? [],
    })
    setQ('')
    setOpen(false)
    setCreating(false)
  }

  async function create() {
    if (!category) return
    setNote(null)
    try {
      pick(
        await unwrap(api.POST('/api/v1/technologies', { body: { name: term, defaultCategoryId: category } })),
      )
    } catch (error) {
      const existing =
        error instanceof ApiError
          ? (error.problem?.['existing'] as Parameters<typeof pick>[0] | undefined)
          : undefined
      if (existing) {
        pick(existing)
        setNote(t('exists', { name: existing.name }))
      } else setNote(problem(error))
    }
  }

  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div
        className={cn(
          'flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-[13px] focus-within:border-primary',
          disabled && 'opacity-60',
        )}
      >
        <Search aria-hidden strokeWidth={1.75} className="size-3.5 shrink-0 text-muted" />
        <input
          id={id}
          role="combobox"
          aria-expanded={open && term.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          disabled={disabled}
          value={open ? q : (value?.name ?? q)}
          placeholder={t('placeholder')}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onChange={(event) => {
            setQ(event.target.value)
            setOpen(true)
          }}
          className="min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-muted"
        />
      </div>
      {open && term.length > 0 ? (
        <ul
          id={`${id}-list`}
          role="listbox"
          onPointerDown={(event) => event.preventDefault()}
          style={LISTBOX_STYLE}
          className="absolute inset-x-0 top-full z-30 mt-1 overflow-y-auto overscroll-contain rounded-xl border bg-background p-1 shadow-card"
        >
          {items.map((tech) => (
            <li key={tech.id} role="option" aria-selected={tech.id === value?.id}>
              <button
                type="button"
                onClick={() => pick(tech)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] hover:bg-surface-2"
              >
                <span className="font-medium">{tech.name}</span>
                {tech.aliases.length > 0 ? (
                  <span className="truncate text-xs text-muted">{tech.aliases.join(', ')}</span>
                ) : null}
                <span className="ml-auto text-xs text-muted">{tech.defaultCategory.label}</span>
              </button>
            </li>
          ))}
          {results.isError ? (
            <li>
              <QueryError query={results} compact />
            </li>
          ) : items.length === 0 && !results.isFetching ? (
            <li className="px-3 py-2 text-xs text-muted">{t('none')}</li>
          ) : null}
          {canCreate && !exact ? (
            <li role="option" aria-selected={false}>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-link hover:bg-surface-2"
              >
                <Plus aria-hidden className="size-3.5" />
                {t('create', { name: term })}
              </button>
            </li>
          ) : null}
          {canCreate && creating ? (
            <li className="flex flex-wrap items-center gap-2 border-t px-2 pt-2 pb-1">
              <CategoryPicker categories={categories} value={category} onChange={setCategory} />
              <Button type="button" size="toolbar" onClick={() => void create()}>
                {t('submit')}
              </Button>
            </li>
          ) : null}
        </ul>
      ) : null}
      {note ? <p className="mt-1 text-xs text-muted">{note}</p> : null}
    </div>
  )
}
