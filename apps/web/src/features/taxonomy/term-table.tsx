'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Info, Layers, Pencil, Plus, Shapes, Sparkles, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { termMeta } from './term-meta'

type Term = Schemas['TaxonomyTermDto']
type Scheme = 'tech_category' | 'architect_area'
const SCHEMES: readonly { value: Scheme; icon: typeof Layers }[] = [
  { value: 'tech_category', icon: Shapes },
  { value: 'architect_area', icon: Layers },
]
const SUCCESS_HOLD = 900
const CODE = /^[a-z][a-z0-9-]{1,39}$/

function useTerms(scheme: Scheme) {
  return useQuery({
    queryKey: ['terms', scheme],
    queryFn: () =>
      unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme, includeInactive: true } } })),
  })
}

function Switch({ checked, label, onChange }: { checked: boolean; label: string; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        'relative h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
        checked ? 'bg-st-accepted' : 'bg-border',
      )}
    >
      <span
        aria-hidden
        className="absolute top-[3px] left-[3px] size-[18px] rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(0.34,1.5,0.64,1)]"
        style={{ transform: `translateX(${checked ? 16 : 0}px)` }}
      />
    </button>
  )
}

function TermCard({
  term,
  toggleable,
  onRename,
  onToggle,
}: {
  term: Term
  toggleable: boolean
  onRename: (label: string) => void
  onToggle: () => void
}) {
  const t = useTranslations('taxonomy')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(term.label)
  const { icon: Icon, tone } = termMeta(term.code)
  const usage = term.usage ?? 0

  return (
    <li
      className={cn(
        'group m-value-roll flex min-h-[84px] items-center gap-4 rounded-2xl border bg-surface px-4 py-3 transition-all hover:-translate-y-0.5 hover:shadow-card',
        !term.active && 'bg-surface/50',
      )}
    >
      <span
        className={cn(
          'grid size-11 shrink-0 place-items-center rounded-xl',
          tone,
          !term.active && 'opacity-50 grayscale',
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      {editing ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            onRename(draft)
            setEditing(false)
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
            onClick={() => {
              setEditing(false)
              setDraft(term.label)
            }}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <X aria-hidden className="size-4" />
          </button>
        </form>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1">
              <span
                className={cn('truncate text-sm font-black', term.active ? 'text-foreground' : 'text-muted')}
              >
                {term.label}
              </span>
              <button
                type="button"
                aria-label={t('rename', { label: term.label })}
                onClick={() => setEditing(true)}
                className="grid size-6 shrink-0 place-items-center rounded-full text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-2 hover:text-foreground focus-visible:opacity-100"
              >
                <Pencil aria-hidden className="size-3" />
              </button>
            </p>
            <p className="mt-1 flex items-center gap-2 text-[11px]">
              <span className="truncate font-mono text-muted">{term.code}</span>
              <span aria-hidden className="size-0.5 rounded-full bg-muted" />
              <span className={cn('shrink-0 font-bold', usage > 0 ? 'text-link' : 'text-muted')}>
                {t('usage', { count: usage })}
              </span>
            </p>
          </div>
          {toggleable ? (
            <Switch checked={term.active} label={t('toggle', { label: term.label })} onChange={onToggle} />
          ) : null}
        </>
      )}
    </li>
  )
}

export function TermTable() {
  const t = useTranslations('taxonomy')
  const client = useQueryClient()
  const message = useProblemMessage()
  const [scheme, setScheme] = useState<Scheme>('tech_category')
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const tech = useTerms('tech_category')
  const areas = useTerms('architect_area')
  const current = scheme === 'tech_category' ? tech : areas
  const terms = current.data ?? []
  const active = terms.filter((x) => x.active)
  const inactive = terms.filter((x) => !x.active)

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { label?: string; active?: boolean } }) =>
      unwrap(api.PATCH('/api/v1/taxonomy/terms/{termId}', { params: { path: { termId: id } }, body })),
    onSuccess: () => {
      setError(null)
      return client.invalidateQueries({ queryKey: ['terms', scheme] })
    },
    onError: (cause) => setError(message(cause)),
  })

  async function add() {
    setError(null)
    setState('loading')
    try {
      await unwrap(api.POST('/api/v1/taxonomy/terms', { body: { code: code.trim(), label: label.trim() } }))
      setState('success')
      await client.invalidateQueries({ queryKey: ['terms', 'tech_category'] })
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

  const ready = CODE.test(code.trim()) && label.trim().length > 0
  const preview = termMeta(code.trim() || 'new')
  const counts: Record<Scheme, number | undefined> = {
    tech_category: tech.data?.filter((x) => x.active).length,
    architect_area: areas.data?.filter((x) => x.active).length,
  }

  const grid = (list: Term[]) => (
    <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {list.map((term) => (
        <TermCard
          key={term.id}
          term={term}
          toggleable={scheme === 'tech_category'}
          onRename={(next) => update.mutate({ id: term.id, body: { label: next } })}
          onToggle={() => update.mutate({ id: term.id, body: { active: !term.active } })}
        />
      ))}
    </ul>
  )

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="grid gap-4 lg:sticky lg:top-20">
        <div role="radiogroup" aria-label={t('scheme')} className="grid gap-2">
          {SCHEMES.map(({ value, icon: Icon }) => {
            const selected = scheme === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setScheme(value)
                  setError(null)
                }}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border p-4 text-left transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  selected
                    ? 'border-primary bg-primary/6 shadow-[0_0_0_3px_rgb(30_100_220/0.12)]'
                    : 'bg-surface hover:border-muted',
                )}
              >
                <span
                  className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-xl',
                    selected ? 'bg-primary text-white' : 'bg-surface-2 text-muted',
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-black text-foreground">{t(`schemes.${value}`)}</span>
                  <span className="block text-xs text-muted">{t(`schemeHints.${value}`)}</span>
                </span>
                <span className="text-lg font-black text-brand tabular-nums">{counts[value] ?? '–'}</span>
              </button>
            )
          })}
        </div>

        {scheme === 'tech_category' ? (
          <form
            className="grid gap-3 rounded-3xl border bg-surface p-5"
            onSubmit={(event) => {
              event.preventDefault()
              if (ready) void add()
            }}
          >
            <p className="flex items-center gap-2 text-sm font-black text-foreground">
              <Sparkles aria-hidden className="size-4 text-primary" />
              {t('newTitle')}
            </p>
            <div className="flex items-center gap-3 rounded-2xl bg-background p-3">
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', preview.tone)}>
                <preview.icon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-black text-foreground">
                  {label.trim() || t('previewLabel')}
                </span>
                <span className="block truncate font-mono text-xs text-muted">{code.trim() || 'code'}</span>
              </span>
            </div>
            <SpringyInput
              size="sm"
              label={t('label')}
              value={label}
              maxLength={50}
              autoComplete="off"
              onChange={(event) => setLabel(event.target.value)}
            />
            <SpringyInput
              size="sm"
              label={t('code')}
              value={code}
              maxLength={40}
              autoComplete="off"
              hint={t('codeHint')}
              onChange={(event) => setCode(event.target.value.toLowerCase())}
            />
            <LoadingButton
              type="submit"
              state={state}
              successLabel={t('added')}
              disabled={!ready}
              className={cn(
                '[&>button]:h-9 [&>button]:text-sm',
                ready || state !== 'idle' ? undefined : 'opacity-40',
              )}
            >
              <Plus aria-hidden className="size-4" />
              {t('add')}
            </LoadingButton>
          </form>
        ) : (
          <div className="flex gap-3 rounded-3xl border bg-surface p-5 text-sm text-muted">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
            {t('areaNote')}
          </div>
        )}
      </aside>

      <div className="grid gap-6">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <section aria-labelledby="active-terms">
          <h2 id="active-terms" className="mb-3 flex items-center gap-2 text-sm font-black text-foreground">
            {t('activeSection')}
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-link tabular-nums">
              {active.length}
            </span>
          </h2>
          {current.data ? (
            grid(active)
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[84px] animate-pulse rounded-2xl bg-surface-2" />
              ))}
            </div>
          )}
        </section>
        {inactive.length > 0 ? (
          <section aria-labelledby="inactive-terms" className="border-t pt-6">
            <h2 id="inactive-terms" className="mb-3 flex items-center gap-2 text-sm font-black text-muted">
              {t('inactiveSection')}
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs tabular-nums">
                {inactive.length}
              </span>
            </h2>
            {grid(inactive)}
          </section>
        ) : null}
      </div>
    </div>
  )
}
