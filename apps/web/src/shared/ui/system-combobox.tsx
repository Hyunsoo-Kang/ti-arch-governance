'use client'

import { useQuery } from '@tanstack/react-query'
import { Plus, Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { ApiError } from '@/shared/lib/api/problem'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import type { DivisionCode } from '@/shared/lib/divisions'
import { Button } from '@/shared/ui/button'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { QueryError } from '@/shared/ui/query-error'

export interface SystemRef {
  id: string
  name: string
}

/** `divisions`는 등록할 때 고를 수 있는 소속 부문(사용자 권한 범위)이다 */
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
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [division, setDivision] = useState<DivisionCode | undefined>(divisions[0]?.code)
  const [note, setNote] = useState<string | null>(null)
  const term = q.trim()
  const results = useQuery({ ...sharedQueries.systemSearch(term), enabled: open && term.length > 0 })
  const items = (results.data?.items ?? []).filter((s) => !value.some((v) => v.id === s.id))
  const exact = (results.data?.items ?? []).some((i) => i.name.toLowerCase() === term.toLowerCase())
  const full = value.length >= max

  const add = (system: SystemRef) => {
    if (!value.some((v) => v.id === system.id)) onChange([...value, { id: system.id, name: system.name }])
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
        <div className="relative max-w-md">
          <label htmlFor={id} className="sr-only">
            {t('label')}
          </label>
          <div className="flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-[13px] focus-within:border-primary">
            <Search aria-hidden strokeWidth={1.75} className="size-3.5 shrink-0 text-muted" />
            <input
              id={id}
              role="combobox"
              aria-expanded={open && term.length > 0}
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              value={q}
              placeholder={t('placeholder')}
              onFocus={() => setOpen(true)}
              onBlur={() => window.setTimeout(() => setOpen(false), 150)}
              onChange={(event) => {
                setQ(event.target.value)
                setOpen(true)
              }}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
            />
          </div>
          {open && term.length > 0 ? (
            <ul
              id={`${id}-list`}
              role="listbox"
              onPointerDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border bg-background p-1 shadow-card"
            >
              {items.map((system) => (
                <li key={system.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    onClick={() => add(system)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] hover:bg-surface-2"
                  >
                    <span className="font-medium">{system.name}</span>
                    {system.aliases.length > 0 ? (
                      <span className="truncate text-xs text-muted">{system.aliases.join(', ')}</span>
                    ) : null}
                    <span className="ml-auto text-xs text-muted">{system.division.name}</span>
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
              {!exact && divisions.length > 0 ? (
                <li role="option" aria-selected={false}>
                  <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-link hover:bg-surface-2',
                    )}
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
          ) : null}
        </div>
      )}
      {note ? <p className="text-xs text-muted">{note}</p> : null}
    </div>
  )
}
