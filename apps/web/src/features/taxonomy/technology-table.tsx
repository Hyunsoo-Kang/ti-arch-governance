'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { GitMerge, Pencil, Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { Pagination } from '@/shared/ui/pagination'

type Tech = Schemas['TechnologyDto']
const PAGE = 12

function EditDialog({
  tech,
  categories,
  onDone,
}: {
  tech: Tech
  categories: { id: string; label: string }[]
  onDone: () => void
}) {
  const t = useTranslations('taxonomy.technology')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(tech.name)
  const [aliases, setAliases] = useState(tech.aliases.join(', '))
  const [category, setCategory] = useState(tech.defaultCategory.id)
  const [active, setActive] = useState(tech.active)
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH('/api/v1/technologies/{id}', {
          params: { path: { id: tech.id } },
          body: {
            name: name.trim(),
            aliases: aliases
              .split(',')
              .map((a) => a.trim())
              .filter(Boolean),
            defaultCategoryId: category,
            active,
          },
        }),
      ),
    onSuccess: () => {
      setOpen(false)
      onDone()
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="ghost" size="toolbar" disabled={tech.mergedInto !== null}>
          <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
          {t('edit')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between">
            <Dialog.Title className="text-lg font-black text-brand">{t('editTitle')}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{t('editTitle')}</Dialog.Description>
          <SpringyInput
            label={t('name')}
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
          <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
          <SpringDropdown
            label={t('category')}
            placeholder=""
            value={category}
            options={categories.map((c) => ({ value: c.id, label: c.label }))}
            onChange={setCategory}
          />
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            {t('activeToggle')}
          </label>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Button type="button" disabled={save.isPending || !name.trim()} onClick={() => save.mutate()}>
            {t('save')}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function MergeDialog({ tech, onDone }: { tech: Tech; onDone: () => void }) {
  const t = useTranslations('taxonomy.technology')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [target, setTarget] = useState<Tech | null>(null)
  const [error, setError] = useState<string | null>(null)
  const results = useQuery({
    queryKey: ['technologies', 'merge', q.trim()],
    enabled: open && q.trim().length > 0,
    queryFn: () => unwrap(api.GET('/api/v1/technologies', { params: { query: { q: q.trim(), limit: 8 } } })),
  })
  const merge = useMutation({
    mutationFn: (intoId: string) =>
      unwrap(
        api.POST('/api/v1/technologies/{id}/merge', { params: { path: { id: tech.id } }, body: { intoId } }),
      ),
    onSuccess: () => {
      setOpen(false)
      onDone()
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="ghost" size="toolbar" disabled={tech.mergedInto !== null}>
          <GitMerge aria-hidden strokeWidth={1.75} className="size-4" />
          {t('merge')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <Dialog.Title className="text-lg font-black text-brand">
            {t('mergeTitle', { name: tech.name })}
          </Dialog.Title>
          <Dialog.Description className="text-sm leading-relaxed text-muted">
            {t('mergeLead')}
          </Dialog.Description>
          <SpringyInput label={t('mergeTarget')} size="sm" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="flex flex-col">
            {(results.data?.items ?? [])
              .filter((r) => r.id !== tech.id)
              .map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-pressed={target?.id === r.id}
                    onClick={() => setTarget(r)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2',
                      target?.id === r.id && 'bg-sky',
                    )}
                  >
                    <span className="font-medium">{r.name}</span>
                    <span className="ml-auto text-xs text-muted">{r.defaultCategory.label}</span>
                  </button>
                </li>
              ))}
          </ul>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Button
            type="button"
            disabled={!target || merge.isPending}
            onClick={() => target && merge.mutate(target.id)}
          >
            {t('mergeSubmit')}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 공유 기술 목록 관리(FR-003b, 관리자) */
export function TechnologyTable({ categories }: { categories: { id: string; label: string }[] }) {
  const t = useTranslations('taxonomy.technology')
  const client = useQueryClient()
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [page, setPage] = useState(1)
  const list = useQuery({
    queryKey: ['technologies', 'admin', q, includeInactive, page],
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/technologies', {
          params: { query: { ...(q ? { q } : {}), includeInactive, page, limit: PAGE } },
        }),
      ),
  })
  const refresh = () => client.invalidateQueries({ queryKey: ['technologies'] })
  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const from = total > 0 ? (page - 1) * PAGE + 1 : 0
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <form
          role="search"
          className="w-full sm:w-72"
          onSubmit={(event) => {
            event.preventDefault()
            setQ(draft.trim())
            setPage(1)
          }}
        >
          <SpringyInput
            label={t('search')}
            size="sm"
            value={draft}
            trailing={<Search aria-hidden strokeWidth={1.75} className="size-4 text-muted" />}
            onChange={(e) => setDraft(e.target.value)}
          />
        </form>
        <label className="ml-1 inline-flex h-9 items-center gap-2 text-[13px] text-muted">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={includeInactive}
            onChange={(e) => {
              setIncludeInactive(e.target.checked)
              setPage(1)
            }}
          />
          {t('includeInactive')}
        </label>
      </div>
      <div className="overflow-hidden rounded-xl border bg-background">
        <table className="w-full table-fixed text-[13px]">
          <thead className="border-b bg-surface text-left text-xs text-muted">
            <tr className="h-11">
              <th scope="col" className="px-4 font-medium">
                {t('columns.name')}
              </th>
              <th scope="col" className="hidden w-48 px-4 font-medium md:table-cell">
                {t('columns.category')}
              </th>
              <th scope="col" className="w-40 px-4 font-medium">
                {t('columns.status')}
              </th>
              <th scope="col" className="w-56 px-4" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((tech) => (
              <tr key={tech.id} className="h-14 hover:bg-surface">
                <td className="px-4">
                  <span className="block truncate font-medium">{tech.name}</span>
                  {tech.aliases.length > 0 ? (
                    <span className="block truncate text-xs text-muted">{tech.aliases.join(', ')}</span>
                  ) : null}
                </td>
                <td className="hidden truncate px-4 text-muted md:table-cell">
                  {tech.defaultCategory.label}
                </td>
                <td className="px-4 text-xs text-muted">
                  {tech.mergedInto
                    ? t('mergedInto', { name: tech.mergedInto.name })
                    : tech.active
                      ? t('active')
                      : t('inactive')}
                </td>
                <td className="px-4">
                  <span className="flex justify-end gap-1">
                    <EditDialog tech={tech} categories={categories} onDone={() => void refresh()} />
                    <MergeDialog tech={tech} onDone={() => void refresh()} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.data && items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t('empty')}</p>
        ) : null}
      </div>
      {total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted tabular-nums">
            {t('range', { from, to: Math.min(total, page * PAGE), total })}
          </p>
          <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / PAGE))} onChange={setPage} />
        </div>
      ) : null}
      <p className="text-xs text-muted">{t('note')}</p>
    </div>
  )
}
