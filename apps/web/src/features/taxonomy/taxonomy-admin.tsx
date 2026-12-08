'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import { taxonomyKeys, taxonomyQueries } from './queries'
import { ClientAdmin } from './clients-admin'
import { SystemTable } from './systems/system-table'
import { TechnologyTable } from './technologies/technology-table'
import { AddTerm } from './terms/add-term'
import { TermTree } from './terms/term-tree'
import { QueryError } from '@/shared/ui/query-error'

type Scheme = Schemas['TaxonomyScheme']
type Tab = Scheme | 'technology' | 'system' | 'client'
const TABS: readonly Tab[] = ['tech_category', 'architect_area', 'technology', 'system', 'client']
const TOAST_MS = 2600

export function TaxonomyAdmin() {
  const t = useTranslations('taxonomy')
  const client = useQueryClient()
  const message = useProblemMessage()
  const [tab, setTab] = useState<Tab>('tech_category')
  const scheme: Scheme = tab === 'architect_area' ? 'architect_area' : 'tech_category'
  const [error, setError] = useState<string | null>(null)
  const tech = useQuery(taxonomyQueries.schemeTerms('tech_category'))
  const divisions = useQuery(taxonomyQueries.divisions())
  const areas = useQuery(taxonomyQueries.schemeTerms('architect_area'))
  const current = scheme === 'tech_category' ? tech : areas
  const terms = [...(current.data ?? [])].sort((a, b) => Number(b.active) - Number(a.active))
  const refresh = () => client.invalidateQueries({ queryKey: taxonomyKeys.terms() })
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
      toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS)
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
              {value === 'technology' || value === 'system' || value === 'client' ? null : (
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

      {tab === 'client' ? (
        <>
          <QueryError query={divisions} compact />
          <ClientAdmin divisions={(divisions.data ?? []).map((d) => ({ code: d.code, name: d.name }))} />
        </>
      ) : tab === 'system' ? (
        <>
          <QueryError query={divisions} compact />
          <SystemTable divisions={(divisions.data ?? []).map((d) => ({ code: d.code, name: d.name }))} />
        </>
      ) : tab === 'technology' ? (
        <>
          <QueryError query={tech} compact />
          <TechnologyTable
            categories={(tech.data ?? [])
              .filter((c) => c.active)
              .map((c) => ({ id: c.id, label: c.label, parentId: c.parentId, specTemplate: c.specTemplate }))}
          />
        </>
      ) : (
        <>
          {error ? <Alert tone="error">{error}</Alert> : null}

          <div className="relative overflow-hidden overscroll-contain rounded-xl border bg-background lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {current.isError ? (
              <QueryError query={current} />
            ) : current.data ? (
              <TermTree
                terms={terms}
                editable={scheme === 'tech_category'}
                onSaved={refresh}
                onRename={(item, label) => update.mutate({ id: item.id, body: { label } })}
                onToggle={(item) => update.mutate({ id: item.id, body: { active: !item.active } })}
                onDelete={(item) => remove.mutateAsync({ id: item.id, label: item.label })}
              />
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
