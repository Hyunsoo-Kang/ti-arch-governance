'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { DropdownMenu } from 'radix-ui'
import { useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { HoldButton } from '@/shared/ui/motion/hold-button'
import { MorphPanel } from '@/shared/ui/motion/morph-panel'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { termMeta } from './term-meta'

type Term = Schemas['TaxonomyTermDto']
type Scheme = 'tech_category' | 'architect_area'
const SCHEMES: readonly Scheme[] = ['tech_category', 'architect_area']
const SUCCESS_HOLD = 900
const CODE = /^[a-z][a-z0-9-]{1,39}$/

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

function AddTerm({
  onAdded,
  onError,
}: {
  onAdded: () => Promise<unknown>
  onError: (cause: unknown) => void
}) {
  const t = useTranslations('taxonomy')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [state, setState] = useState<LoadingState>('idle')
  const ready = CODE.test(code.trim()) && label.trim().length > 0

  async function add() {
    setState('loading')
    try {
      await unwrap(api.POST('/api/v1/taxonomy/terms', { body: { code: code.trim(), label: label.trim() } }))
      setState('success')
      await onAdded()
      window.setTimeout(() => {
        setOpen(false)
        setState('idle')
        setCode('')
        setLabel('')
      }, SUCCESS_HOLD)
    } catch (cause) {
      setState('idle')
      onError(cause)
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-action px-4 text-sm font-bold text-white transition-[background-color,opacity] hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
          open && 'opacity-0',
        )}
      >
        <Plus aria-hidden className="size-4" />
        {t('add')}
      </button>
      <MorphPanel
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={buttonRef}
        width={360}
        label={t('newTitle')}
      >
        <form
          className="grid gap-3 p-5"
          onSubmit={(event) => {
            event.preventDefault()
            if (ready) void add()
          }}
        >
          <p className="text-sm font-black text-foreground">{t('newTitle')}</p>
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
            {t('add')}
          </LoadingButton>
        </form>
      </MorphPanel>
    </>
  )
}

function TermRow({
  term,
  editable,
  onRename,
  onToggle,
  onDelete,
}: {
  term: Term
  editable: boolean
  onRename: (label: string) => void
  onToggle: () => void
  onDelete: () => void
}) {
  const t = useTranslations('taxonomy')
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view')
  const [draft, setDraft] = useState(term.label)
  const { icon: Icon, tone } = termMeta(term.code)
  const usage = term.usage ?? 0
  const deletable = editable && usage === 0

  return (
    <li
      className={cn(
        'flex min-h-[60px] items-center gap-3 px-4 py-2.5 transition-colors',
        mode === 'delete' ? 'bg-danger/5' : 'hover:bg-surface-2/40',
      )}
    >
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg',
          tone,
          !term.active && 'opacity-50 grayscale',
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>

      {mode === 'rename' ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            onRename(draft)
            setMode('view')
          }}
        >
          <SpringyInput
            size="sm"
            label={t('label')}
            value={draft}
            maxLength={50}
            autoFocus
            className="max-w-xs min-w-0 flex-1"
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
              setMode('view')
              setDraft(term.label)
            }}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <X aria-hidden className="size-4" />
          </button>
        </form>
      ) : mode === 'delete' ? (
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <p className="truncate text-sm font-bold text-danger">
            {t('deleteConfirm', { label: term.label })}
          </p>
          <span className="flex shrink-0 items-center gap-1.5">
            <HoldButton
              label={t('holdLabel', { label: term.label })}
              doneLabel={t('deleted')}
              onConfirm={onDelete}
            >
              <Trash2 aria-hidden className="size-3.5" />
              {t('holdDelete')}
            </HoldButton>
            <button
              type="button"
              onClick={() => setMode('view')}
              className="h-8 rounded-full px-3 text-xs font-bold text-muted hover:bg-surface-2"
            >
              {t('cancel')}
            </button>
          </span>
        </div>
      ) : (
        <>
          <p className="flex min-w-0 flex-1 items-baseline gap-2">
            <span
              className={cn('truncate text-sm font-bold', term.active ? 'text-foreground' : 'text-muted')}
            >
              {term.label}
            </span>
            <span className="truncate font-mono text-xs text-muted">{term.code}</span>
            {term.active ? null : (
              <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
                {t('inactive')}
              </span>
            )}
          </p>
          <span
            className={cn(
              'hidden w-24 shrink-0 text-right text-xs sm:block',
              usage > 0 ? 'text-foreground' : 'text-muted',
            )}
          >
            {t('usage', { count: usage })}
          </span>
          {editable ? (
            <Switch checked={term.active} label={t('toggle', { label: term.label })} onChange={onToggle} />
          ) : null}
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger
              aria-label={t('more', { label: term.label })}
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none data-[state=open]:bg-surface-2"
            >
              <MoreHorizontal aria-hidden className="size-4" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="m-pop-menu z-50 w-56 rounded-xl border bg-background p-1 shadow-card"
              >
                <DropdownMenu.Item
                  onSelect={() => setMode('rename')}
                  className="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm font-bold text-foreground outline-none data-[highlighted]:bg-surface-2"
                >
                  <Pencil aria-hidden className="size-3.5 text-muted" />
                  {t('renameItem')}
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  disabled={!deletable}
                  onSelect={() => setMode('delete')}
                  className="flex cursor-pointer items-start gap-2 rounded-lg px-2.5 py-2 text-sm font-bold text-danger outline-none data-[disabled]:cursor-not-allowed data-[disabled]:text-muted data-[highlighted]:bg-danger/8"
                >
                  <Trash2 aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {t('delete')}
                    {deletable ? null : (
                      <span className="mt-0.5 block text-[11px] font-medium">
                        {editable ? t('deleteBlocked') : t('deleteArea')}
                      </span>
                    )}
                  </span>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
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
  const [error, setError] = useState<string | null>(null)
  const query = (s: Scheme) => ({
    queryKey: ['terms', s] as const,
    queryFn: () =>
      unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme: s, includeInactive: true } } })),
  })
  const tech = useQuery(query('tech_category'))
  const areas = useQuery(query('architect_area'))
  const current = scheme === 'tech_category' ? tech : areas
  const terms = [...(current.data ?? [])].sort((a, b) => Number(b.active) - Number(a.active))
  const refresh = () => client.invalidateQueries({ queryKey: ['terms'] })
  const fail = (cause: unknown) => setError(message(cause))

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { label?: string; active?: boolean } }) =>
      unwrap(api.PATCH('/api/v1/taxonomy/terms/{termId}', { params: { path: { termId: id } }, body })),
    onSuccess: () => {
      setError(null)
      return refresh()
    },
    onError: fail,
  })
  const remove = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/api/v1/taxonomy/terms/{termId}', { params: { path: { termId: id } } })),
    onSuccess: () => {
      setError(null)
      return refresh()
    },
    onError: fail,
  })

  const count = (s: Scheme) => (s === 'tech_category' ? tech : areas).data?.filter((x) => x.active).length

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label={t('scheme')} className="flex rounded-full border bg-surface p-1">
          {SCHEMES.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scheme === value}
              onClick={() => {
                setScheme(value)
                setError(null)
              }}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                scheme === value ? 'bg-action text-white' : 'text-muted hover:text-foreground',
              )}
            >
              {t(`schemes.${value}`)}
              <span className={cn('text-xs tabular-nums', scheme === value ? 'text-white/75' : 'text-muted')}>
                {count(value) ?? ''}
              </span>
            </button>
          ))}
        </div>
        {scheme === 'tech_category' ? <AddTerm onAdded={refresh} onError={fail} /> : null}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="overflow-hidden rounded-2xl border bg-surface">
        {current.data ? (
          <ul className="divide-y">
            {terms.map((term) => (
              <TermRow
                key={term.id}
                term={term}
                editable={scheme === 'tech_category'}
                onRename={(label) => update.mutate({ id: term.id, body: { label } })}
                onToggle={() => update.mutate({ id: term.id, body: { active: !term.active } })}
                onDelete={() => remove.mutate(term.id)}
              />
            ))}
          </ul>
        ) : (
          <div className="grid divide-y">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex h-[60px] items-center px-4">
                <span className="h-3 w-1/3 animate-pulse rounded-full bg-surface-2" />
              </div>
            ))}
          </div>
        )}
      </div>
      <p className="text-xs text-muted">{scheme === 'tech_category' ? t('techNote') : t('areaNote')}</p>
    </div>
  )
}
