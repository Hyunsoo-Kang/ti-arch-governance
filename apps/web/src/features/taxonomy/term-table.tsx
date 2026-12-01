'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Fragment, type ReactNode, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'
import { SpecTemplateEditor } from './spec-template-editor'
import { SystemTable } from './system-table'
import { TechnologyTable } from './technology-table'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { HoldIconButton } from '@/shared/ui/motion/hold-button'
import { MorphPanel } from '@/shared/ui/motion/morph-panel'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { termMeta } from './term-meta'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'

type Term = Schemas['TaxonomyTermDetailDto']
type Scheme = 'tech_category' | 'architect_area'
type Tab = Scheme | 'technology' | 'system'
const TABS: readonly Tab[] = ['tech_category', 'architect_area', 'technology', 'system']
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
  parents,
  onAdded,
  onError,
}: {
  parents: { id: string; label: string }[]
  onAdded: () => Promise<unknown>
  onError: (cause: unknown) => void
}) {
  const t = useTranslations('taxonomy')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')
  const [parent, setParent] = useState('none')
  const [state, setState] = useState<LoadingState>('idle')
  const ready = CODE.test(code.trim()) && label.trim().length > 0

  async function add() {
    setState('loading')
    try {
      await unwrap(
        api.POST('/api/v1/taxonomy/terms', {
          body: {
            code: code.trim(),
            label: label.trim(),
            ...(parent !== 'none' ? { parentId: parent } : {}),
          },
        }),
      )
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
          <SpringDropdown
            size="sm"
            label={t('parent')}
            placeholder=""
            value={parent}
            options={[
              { value: 'none', label: t('parentNone') },
              ...parents.map((p) => ({ value: p.id, label: p.label })),
            ]}
            onChange={setParent}
          />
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
  depth = 0,
  extra,
  locked = false,
  onRename,
  onToggle,
  onDelete,
}: {
  term: Term
  editable: boolean
  /** 1 = 소분류(들여 씀) */
  depth?: number
  extra?: ReactNode
  /** 소분류가 달린 대분류처럼 쓰임과 무관하게 지울 수 없을 때 */
  locked?: boolean
  onRename: (label: string) => void
  onToggle: () => void
  onDelete: () => Promise<unknown>
}) {
  const t = useTranslations('taxonomy')
  const [renaming, setRenaming] = useState(false)
  const [arming, setArming] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [draft, setDraft] = useState(term.label)
  const { icon: Icon, tone } = termMeta(term.code)
  const usage = term.usage ?? 0
  const iconButton =
    'grid size-9 shrink-0 place-items-center rounded-full text-inherit transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'

  return (
    <li
      className={cn(
        'group flex min-h-[60px] items-center gap-2 px-3 py-2.5 transition-colors duration-300 sm:gap-3 sm:px-4',
        depth > 0 && 'min-h-[52px] bg-surface/30 pl-6 sm:pl-12',
        arming ? 'bg-danger/6' : 'hover:bg-surface-2/40',
        leaving && 'm-row-delete pointer-events-none',
      )}
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget || !leaving) return
        onDelete().catch(() => setLeaving(false))
      }}
    >
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg transition-all duration-300',
          arming ? 'bg-danger/12 text-danger' : tone,
          !term.active && !arming && 'opacity-50 grayscale',
        )}
      >
        <Icon aria-hidden className="size-4" />
      </span>

      {renaming ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            onRename(draft)
            setRenaming(false)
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
              setRenaming(false)
              setDraft(term.label)
            }}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <X aria-hidden className="size-4" />
          </button>
        </form>
      ) : (
        <>
          {/* 좁은 화면에서도 이름이 보이게 최소 폭을 두고, 코드는 넓은 화면에서만 보인다 */}
          <p className="flex min-w-24 flex-1 items-baseline gap-2">
            <span
              className={cn(
                'truncate text-sm font-bold transition-colors',
                arming ? 'text-danger' : term.active ? 'text-foreground' : 'text-muted',
              )}
            >
              {term.label}
            </span>
            <span
              className={cn(
                'truncate text-xs',
                arming ? 'font-bold text-danger/80' : 'hidden font-mono text-muted sm:inline',
              )}
            >
              {arming ? t('holding') : term.code}
            </span>
            {term.active || arming ? null : (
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
          {extra}
          {editable ? (
            <Switch checked={term.active} label={t('toggle', { label: term.label })} onChange={onToggle} />
          ) : null}
          <span className="flex items-center text-muted/70 transition-colors duration-200 group-hover:text-muted">
            <button
              type="button"
              aria-label={t('rename', { label: term.label })}
              title={t('renameItem')}
              onClick={() => setRenaming(true)}
              className={iconButton}
            >
              <Pencil aria-hidden className="size-4" />
            </button>
            {!editable ? null : usage === 0 && !locked ? (
              <HoldIconButton
                label={t('holdLabel', { label: term.label })}
                hint={t('holdDelete')}
                onHoldChange={setArming}
                onConfirm={() => setLeaving(true)}
              >
                <Trash2 aria-hidden className="size-4" />
              </HoldIconButton>
            ) : (
              <span
                title={t('deleteBlocked')}
                className={cn(
                  iconButton,
                  'cursor-not-allowed opacity-35 hover:bg-transparent hover:text-muted',
                )}
              >
                <Trash2 aria-hidden className="size-4" />
                <span className="sr-only">{t('deleteBlockedFor', { label: term.label })}</span>
              </span>
            )}
          </span>
        </>
      )}
    </li>
  )
}

export function TermTable() {
  const t = useTranslations('taxonomy')
  const client = useQueryClient()
  const message = useProblemMessage()
  const [tab, setTab] = useState<Tab>('tech_category')
  const scheme: Scheme = tab === 'architect_area' ? 'architect_area' : 'tech_category'
  const [error, setError] = useState<string | null>(null)
  const query = (s: Scheme) => ({
    queryKey: ['terms', s] as const,
    queryFn: () =>
      unwrap(api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme: s, includeInactive: true } } })),
  })
  const tech = useQuery(query('tech_category'))
  const divisions = useQuery({
    queryKey: ['divisions'],
    queryFn: () => unwrap(api.GET('/api/v1/divisions')),
  })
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
  const [toast, setToast] = useState<{ key: number; label: string } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const remove = useMutation({
    mutationFn: ({ id }: { id: string; label: string }) =>
      unwrap(api.DELETE('/api/v1/taxonomy/terms/{termId}', { params: { path: { termId: id } } })),
    onSuccess: (_, { label }) => {
      setError(null)
      setToast({ key: Date.now(), label })
      window.clearTimeout(toastTimer.current)
      toastTimer.current = window.setTimeout(() => setToast(null), 2600)
      return refresh()
    },
    onError: fail,
  })

  const count = (s: Scheme) => (s === 'tech_category' ? tech : areas).data?.filter((x) => x.active).length

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label={t('scheme')}
          className="relative flex max-w-full overflow-x-auto rounded-full border bg-surface p-1"
        >
          <SlidingMark
            selector='[aria-checked="true"]'
            watch={tab}
            className="rounded-full bg-action shadow-sm"
          />
          {TABS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={tab === value}
              onClick={() => {
                setTab(value)
                setError(null)
              }}
              className={cn(
                'relative z-10 flex h-8 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                tab === value ? 'text-white' : 'text-muted hover:text-foreground',
              )}
            >
              {t(`schemes.${value}`)}
              {value === 'technology' || value === 'system' ? null : (
                <span className={cn('text-xs tabular-nums', tab === value ? 'text-white/90' : 'text-muted')}>
                  {count(value) ?? ''}
                </span>
              )}
            </button>
          ))}
        </div>
        {tab === 'tech_category' ? (
          <AddTerm
            parents={(tech.data ?? []).filter((c) => c.parentId === null && c.active)}
            onAdded={refresh}
            onError={fail}
          />
        ) : null}
      </div>

      {tab === 'system' ? (
        <SystemTable divisions={(divisions.data ?? []).map((d) => ({ code: d.code, name: d.name }))} />
      ) : tab === 'technology' ? (
        <TechnologyTable
          categories={(tech.data ?? [])
            .filter((c) => c.active)
            .map((c) => ({ id: c.id, label: c.label, parentId: c.parentId, specTemplate: c.specTemplate }))}
        />
      ) : (
        <>
          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="relative overflow-hidden overscroll-contain rounded-xl border bg-background lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {current.data ? (
              <ul className="divide-y">
                {terms
                  .filter((term) => term.parentId === null)
                  .map((term) => {
                    const row = (item: Term, depth: number) => (
                      <TermRow
                        key={item.id}
                        term={item}
                        depth={depth}
                        locked={terms.some((c) => c.parentId === item.id)}
                        editable={scheme === 'tech_category'}
                        extra={
                          depth > 0 ? (
                            <SpecTemplateEditor term={item} onSaved={refresh} />
                          ) : scheme === 'tech_category' ? (
                            <span className="hidden text-xs text-muted sm:inline">
                              {t('subCount', { count: terms.filter((c) => c.parentId === item.id).length })}
                            </span>
                          ) : null
                        }
                        onRename={(label) => update.mutate({ id: item.id, body: { label } })}
                        onToggle={() => update.mutate({ id: item.id, body: { active: !item.active } })}
                        onDelete={() => remove.mutateAsync({ id: item.id, label: item.label })}
                      />
                    )
                    return (
                      <Fragment key={term.id}>
                        {row(term, 0)}
                        {terms.filter((c) => c.parentId === term.id).map((child) => row(child, 1))}
                      </Fragment>
                    )
                  })}
              </ul>
            ) : (
              <div className="grid divide-y">
                <LoadingStatus />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} aria-hidden className="flex h-[60px] items-center gap-3 px-4">
                    <Skeleton className="size-8 shrink-0 rounded-lg" />
                    <Skeleton className={i % 2 ? 'h-3 w-[46%]' : 'h-3 w-[62%]'} />
                    <Skeleton className="ml-auto h-6 w-10" />
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="text-xs text-muted">{scheme === 'tech_category' ? t('techNote') : t('areaNote')}</p>
        </>
      )}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
        {toast ? (
          <p
            key={toast.key}
            className="m-toast-in flex items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-bold text-background shadow-card"
          >
            <span className="grid size-5 place-items-center rounded-full bg-danger text-white">
              <Trash2 aria-hidden className="size-3" />
            </span>
            {t('deletedToast', { label: toast.label })}
          </p>
        ) : null}
      </div>
    </div>
  )
}
