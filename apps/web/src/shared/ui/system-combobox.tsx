'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ChevronDown, Plus, Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import type { DivisionCode } from '@/shared/lib/divisions'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { Button } from '@/shared/ui/button'
import { inputShellClass, InputShellInput } from '@/shared/ui/field'
import { LISTBOX_STYLE, SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { QueryError } from '@/shared/ui/query-error'

export interface SystemRef {
  id: string
  name: string
}

function SystemOption({ system, onPick }: { system: Schemas['SystemDto']; onPick: () => void }) {
  return (
    <li role="option" aria-selected={false}>
      <button
        type="button"
        onClick={onPick}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2"
      >
        <span className="font-medium">{system.name}</span>
        {system.aliases.length > 0 ? (
          <span className="truncate text-xs text-muted">{system.aliases.join(', ')}</span>
        ) : null}
        <span className="ml-auto shrink-0 text-xs text-muted">{system.division.name}</span>
      </button>
    </li>
  )
}

/**
 * 시스템 고르기. 칸을 누르면 전체 목록이 펼쳐지고, 쓰면 검색한다.
 * `divisions`는 새 시스템을 등록할 때 고를 수 있는 소속 부문(사용자 권한 범위)이다
 */
export function SystemCombobox({
  value,
  onChange,
  divisions,
  disabled,
  max = 10,
}: {
  value: readonly SystemRef[]
  onChange: (next: SystemRef[]) => void
  divisions: { code: DivisionCode; name: string }[]
  disabled?: boolean
  max?: number
}) {
  const t = useTranslations('systems.picker')
  const problem = useProblemMessage()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [division, setDivision] = useState<DivisionCode | undefined>(divisions[0]?.code)
  const [note, setNote] = useState<string | null>(null)
  const term = q.trim()
  const browsing = open && term.length === 0
  const results = useQuery({ ...sharedQueries.systemSearch(term), enabled: open && term.length > 0 })
  const all = useInfiniteQuery({ ...sharedQueries.systemBrowse(), enabled: browsing })
  const picked = (s: { id: string }) => value.some((v) => v.id === s.id)
  const items = (results.data?.items ?? []).filter((s) => !picked(s))
  const browseItems = (all.data?.pages.flatMap((p) => p.items) ?? []).filter((s) => !picked(s))
  const total = all.data?.pages[0]?.total
  const exact = (results.data?.items ?? []).some((i) => i.name.toLowerCase() === term.toLowerCase())
  const full = value.length >= max

  const add = (system: SystemRef) => {
    if (!picked(system)) onChange([...value, { id: system.id, name: system.name }])
    setQ('')
    setOpen(false)
    setCreating(false)
  }

  async function create() {
    if (!division) return
    setNote(null)
    try {
      add(await unwrap(api.POST('/api/v1/systems', { body: { name: term, divisionCode: division } })))
    } catch (error) {
      const existing =
        error instanceof ApiError ? (error.problem?.['existing'] as SystemRef | undefined) : undefined
      if (existing) {
        add(existing)
        setNote(t('exists', { name: existing.name }))
      } else setNote(problem(error))
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 ? (
        <ul aria-label={t('selected')} className="flex flex-wrap gap-1.5">
          {value.map((system) => (
            <li
              key={system.id}
              className="inline-flex items-center gap-1 rounded-full border bg-background py-0.5 pr-1 pl-2.5 text-[13px] font-medium"
            >
              {system.name}
              <button
                type="button"
                disabled={disabled}
                aria-label={t('remove', { name: system.name })}
                onClick={() => onChange(value.filter((v) => v.id !== system.id))}
                className="grid size-5 place-items-center rounded-full text-muted hover:bg-surface-2 disabled:opacity-40"
              >
                <X aria-hidden className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {disabled || full ? null : (
        <div className="relative">
          <label htmlFor={id} className="sr-only">
            {t('label')}
          </label>
          <div className={inputShellClass}>
            <Search aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-muted" />
            <InputShellInput
              ref={input}
              id={id}
              role="combobox"
              aria-expanded={open}
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              autoComplete="off"
              value={q}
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
            />
            <button
              type="button"
              tabIndex={-1}
              aria-label={open ? t('closeList') : t('openList')}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => {
                setOpen((o) => !o)
                input.current?.focus()
              }}
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              <ChevronDown aria-hidden className={cn('size-4 transition-transform', open && 'rotate-180')} />
            </button>
          </div>
          {open ? (
            <div
              onPointerDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border bg-background shadow-card"
            >
              {browsing ? (
                <>
                  <p className="flex items-center justify-between border-b px-4 py-2 text-[11px] font-bold text-muted">
                    <span>{t('allTitle')}</span>
                    {total !== undefined ? (
                      <span className="tabular-nums">{t('allCount', { n: total })}</span>
                    ) : null}
                  </p>
                  <ul
                    id={`${id}-list`}
                    role="listbox"
                    style={LISTBOX_STYLE}
                    className="overflow-y-auto overscroll-contain p-1"
                  >
                    {browseItems.map((system) => (
                      <SystemOption key={system.id} system={system} onPick={() => add(system)} />
                    ))}
                    {all.isError ? (
                      <li>
                        <QueryError query={all} compact />
                      </li>
                    ) : all.isPending ? (
                      <li className="px-3 py-2 text-xs text-muted">{t('loading')}</li>
                    ) : browseItems.length === 0 ? (
                      <li className="px-3 py-2 text-xs text-muted">{t('allNone')}</li>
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
                  {items.map((system) => (
                    <SystemOption key={system.id} system={system} onPick={() => add(system)} />
                  ))}
                  {results.isError ? (
                    <li>
                      <QueryError query={results} compact />
                    </li>
                  ) : items.length === 0 && !results.isFetching ? (
                    <li className="px-3 py-2 text-xs text-muted">{t('none')}</li>
                  ) : null}
                  {!exact && divisions.length > 0 ? (
                    <li role="option" aria-selected={false}>
                      <button
                        type="button"
                        onClick={() => setCreating(true)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-link hover:bg-surface-2"
                      >
                        <Plus aria-hidden className="size-3.5" />
                        {t('create', { name: term })}
                      </button>
                    </li>
                  ) : null}
                  {creating ? (
                    <li className="flex flex-wrap items-center gap-2 border-t px-2 pt-2 pb-1">
                      <SpringDropdown
                        size="sm"
                        label={t('division')}
                        placeholder=""
                        value={division}
                        options={divisions.map((d) => ({ value: d.code, label: d.name }))}
                        onChange={setDivision}
                      />
                      <Button type="button" size="toolbar" onClick={() => void create()}>
                        {t('submit')}
                      </Button>
                    </li>
                  ) : null}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      )}
      {note ? <p className="text-xs text-muted">{note}</p> : null}
    </div>
  )
}
