'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Pencil, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'

type Term = Schemas['TaxonomyTermDto']
type Scheme = 'tech_category' | 'architect_area'
const SCHEMES: readonly Scheme[] = ['tech_category', 'architect_area']
const SUCCESS_HOLD = 900

export function TermTable() {
  const t = useTranslations('taxonomy')
  const client = useQueryClient()
  const message = useProblemMessage()
  const [scheme, setScheme] = useState<Scheme>('tech_category')
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  const key = ['terms', scheme] as const
  const query = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme, includeInactive: true } } })),
  })
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { label?: string; active?: boolean } }) =>
      unwrap(api.PATCH('/api/v1/taxonomy/terms/{termId}', { params: { path: { termId: id } }, body })),
    onSuccess: () => {
      setError(null)
      setEditing(null)
      return client.invalidateQueries({ queryKey: key })
    },
    onError: (cause) => setError(message(cause)),
  })

  async function add() {
    setError(null)
    setState('loading')
    try {
      await unwrap(api.POST('/api/v1/taxonomy/terms', { body: { code: code.trim(), label: label.trim() } }))
      setState('success')
      await client.invalidateQueries({ queryKey: key })
      window.setTimeout(() => {
        setState('idle')
        setCode('')
        setLabel('')
      }, SUCCESS_HOLD)
    } catch (cause) {
      setState('idle')
      setError(message(cause))
    }
  }

  const terms = query.data ?? []
  const ready = /^[a-z][a-z0-9-]{1,39}$/.test(code.trim()) && label.trim().length > 0

  return (
    <div className="grid gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="radiogroup" aria-label={t('scheme')} className="flex gap-1.5">
          {SCHEMES.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scheme === value}
              onClick={() => {
                setScheme(value)
                setEditing(null)
                setError(null)
              }}
              className={cn(
                'h-9 rounded-full border px-4 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                scheme === value
                  ? 'border-transparent bg-action text-white'
                  : 'text-muted hover:border-muted hover:text-foreground',
              )}
            >
              {t(`schemes.${value}`)}
            </button>
          ))}
        </div>
        {scheme === 'tech_category' ? (
          <form
            className="flex w-full max-w-2xl items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (ready) void add()
            }}
          >
            <SpringyInput
              size="sm"
              label={t('code')}
              value={code}
              maxLength={40}
              autoComplete="off"
              className="w-44 shrink-0"
              onChange={(event) => setCode(event.target.value.toLowerCase())}
            />
            <SpringyInput
              size="sm"
              label={t('label')}
              value={label}
              maxLength={50}
              autoComplete="off"
              className="min-w-0 flex-1"
              onChange={(event) => setLabel(event.target.value)}
            />
            <LoadingButton
              type="submit"
              width={96}
              state={state}
              successLabel={t('added')}
              disabled={!ready}
              className={cn('[&>button]:h-9', ready || state !== 'idle' ? undefined : 'opacity-40')}
            >
              <Plus aria-hidden className="size-4" />
              {t('add')}
            </LoadingButton>
          </form>
        ) : (
          <p className="text-sm text-muted">{t('areaNote')}</p>
        )}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-busy={query.isFetching}>
        {terms.map((term: Term) => {
          const isEditing = editing === term.id
          return (
            <li
              key={term.id}
              className={cn(
                'm-value-roll flex min-h-[72px] items-center gap-3 rounded-2xl border bg-surface px-4 py-3 transition-opacity',
                !term.active && 'opacity-60',
              )}
            >
              <div className="min-w-0 flex-1">
                {isEditing ? (
                  <form
                    className="flex items-center gap-1.5"
                    onSubmit={(event) => {
                      event.preventDefault()
                      update.mutate({ id: term.id, body: { label: draft } })
                    }}
                  >
                    <SpringyInput
                      size="sm"
                      label={t('label')}
                      value={draft}
                      maxLength={50}
                      autoFocus
                      className="min-w-0 flex-1"
                      onChange={(event) => setDraft(event.target.value)}
                    />
                    <button
                      type="submit"
                      aria-label={t('save')}
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-action text-white hover:bg-action-hover"
                    >
                      <Check aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('cancel')}
                      onClick={() => setEditing(null)}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
                    >
                      <X aria-hidden className="size-4" />
                    </button>
                  </form>
                ) : (
                  <>
                    <p className="flex items-center gap-2">
                      <span className="truncate text-sm font-black text-foreground">{term.label}</span>
                      <button
                        type="button"
                        aria-label={t('rename', { label: term.label })}
                        onClick={() => {
                          setEditing(term.id)
                          setDraft(term.label)
                        }}
                        className="grid size-6 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                      >
                        <Pencil aria-hidden className="size-3" />
                      </button>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-muted">{term.code}</p>
                  </>
                )}
              </div>
              {isEditing || scheme === 'architect_area' ? null : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={term.active}
                  aria-label={t('toggle', { label: term.label })}
                  title={term.active ? t('active') : t('inactive')}
                  onClick={() => update.mutate({ id: term.id, body: { active: !term.active } })}
                  className={cn(
                    'relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
                    term.active ? 'bg-st-accepted' : 'bg-border',
                  )}
                >
                  <span
                    aria-hidden
                    className="absolute top-[3px] left-[3px] size-[22px] rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(0.34,1.5,0.64,1)]"
                    style={{ transform: `translateX(${term.active ? 20 : 0}px)` }}
                  />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
