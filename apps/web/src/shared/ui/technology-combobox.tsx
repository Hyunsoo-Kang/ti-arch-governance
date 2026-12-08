'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ChevronDown, Plus, Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useId, useRef, useState } from 'react'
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
import { inputShellSmClass, InputShellInput } from '@/shared/ui/field'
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
  disabled = false,
  label,
}: {
  value: { id: string; name: string } | null
  onChange: (pick: TechnologyPick) => void
  categories: CategoryOption[]
  disabled?: boolean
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
  const input = useRef<HTMLInputElement>(null)
  // 051 펼친 목록을 대분류·소분류로 좁힌다(검색에도 같이 걸린다)
  const [top, setTop] = useState<string | undefined>(undefined)
  const [sub, setSub] = useState<string | undefined>(undefined)
  const scope = sub ?? top
  const choose = (next: string | undefined) => {
    setTop(next)
    setSub(undefined)
  }
  const browsing = term.length === 0
  const results = useQuery({
    ...sharedQueries.technologySearch(term, scope),
    enabled: open && term.length > 0,
  })
  const all = useInfiniteQuery({ ...sharedQueries.technologyBrowse(scope), enabled: open && browsing })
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

  const browseList = all.data?.pages.flatMap((p) => p.items) ?? []
  const total = all.data?.pages[0]?.total
  const tops = topCategories(categories)
  const subs = top ? subcategoriesOf(categories, top) : []

  const list = (rows: typeof items) =>
    rows.map((tech) => (
      <li key={tech.id} role="option" aria-selected={tech.id === value?.id}>
        <button
          type="button"
          onClick={() => pick(tech)}
          className={cn(
            'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] hover:bg-surface-2',
            tech.id === value?.id && 'bg-surface-2',
          )}
        >
          <span className="font-medium">{tech.name}</span>
          {tech.aliases.length > 0 ? (
            <span className="truncate text-xs text-muted">{tech.aliases.join(', ')}</span>
          ) : null}
          <span className="ml-auto shrink-0 text-xs text-muted">{tech.defaultCategory.label}</span>
        </button>
      </li>
    ))

  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className={cn(inputShellSmClass, disabled && 'cursor-not-allowed bg-surface opacity-60')}>
        <Search aria-hidden strokeWidth={1.75} className="size-3.5 shrink-0 text-muted" />
        <InputShellInput
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          value={open ? q : (value?.name ?? q)}
          placeholder={t('placeholder')}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false)
          }}
          onChange={(event) => {
            setQ(event.target.value)
            setOpen(true)
          }}
          className="font-medium placeholder:font-normal"
        />
        {disabled ? null : (
          <button
            type="button"
            tabIndex={-1}
            aria-label={open ? t('closeList') : t('openList')}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              setOpen((o) => !o)
              input.current?.focus()
            }}
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <ChevronDown aria-hidden className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
          </button>
        )}
      </div>
      {open ? (
        <div
          onPointerDown={(event) => event.preventDefault()}
          className="m-menu-in absolute top-full left-0 z-30 mt-1 w-[min(30rem,calc(100vw-2rem))] min-w-full overflow-hidden rounded-xl border bg-background shadow-card"
        >
          {tops.length > 0 ? (
            <div className="flex flex-col gap-1.5 border-b px-3 py-2">
              <div role="group" aria-label={t('topFilter')} className="flex flex-wrap gap-1">
                <Chip active={!top} onClick={() => choose(undefined)}>
                  {t('allCategories')}
                </Chip>
                {tops.map((c) => (
                  <Chip key={c.id} active={top === c.id} onClick={() => choose(c.id)}>
                    {c.label}
                  </Chip>
                ))}
              </div>
              {subs.length > 1 ? (
                <div role="group" aria-label={t('subFilter')} className="flex flex-wrap gap-1">
                  <Chip small active={!sub} onClick={() => setSub(undefined)}>
                    {t('allSub')}
                  </Chip>
                  {subs.map((c) => (
                    <Chip key={c.id} small active={sub === c.id} onClick={() => setSub(c.id)}>
                      {c.label}
                    </Chip>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {browsing ? (
            <>
              <p className="flex items-center justify-between px-4 pt-2 pb-1 text-[11px] font-bold text-muted">
                <span>{t('browseTitle')}</span>
                {total !== undefined ? (
                  <span className="tabular-nums">{t('count', { n: total })}</span>
                ) : null}
              </p>
              <ul
                id={`${id}-list`}
                role="listbox"
                style={LISTBOX_STYLE}
                className="overflow-y-auto overscroll-contain p-1"
              >
                {list(browseList)}
                {all.isError ? (
                  <li>
                    <QueryError query={all} compact />
                  </li>
                ) : all.isPending ? (
                  <li className="px-3 py-2 text-xs text-muted">{t('loading')}</li>
                ) : browseList.length === 0 ? (
                  <li className="px-3 py-2 text-xs text-muted">{t('none')}</li>
                ) : null}
                {all.hasNextPage ? (
                  <li>
                    <button
                      type="button"
                      disabled={all.isFetchingNextPage}
                      onClick={() => void all.fetchNextPage()}
                      className="w-full rounded-lg px-3 py-2 text-xs font-bold text-link hover:bg-surface-2 disabled:opacity-50"
                    >
                      {t('more')}
                    </button>
                  </li>
                ) : null}
              </ul>
            </>
          ) : (
            <ul
              id={`${id}-list`}
              role="listbox"
              style={LISTBOX_STYLE}
              className="overflow-y-auto overscroll-contain p-1"
            >
              {list(items)}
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
          )}
        </div>
      ) : null}
      {note ? <p className="mt-1 text-xs text-muted">{note}</p> : null}
    </div>
  )
}

function Chip({
  active,
  small = false,
  onClick,
  children,
}: {
  active: boolean
  small?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'rounded-full border px-2.5 py-0.5 font-medium whitespace-nowrap transition-colors',
        small ? 'text-[11px]' : 'text-xs',
        active
          ? 'border-transparent bg-foreground text-background'
          : 'bg-background text-muted hover:bg-surface-2 hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}
