'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { GitMerge, Link2, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { type CategoryOption, CategoryPicker, categoryPath } from '@/shared/ui/category-picker'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { ListFooter } from '@/shared/ui/list-footer'
import { LoadingStatus, SkeletonRows } from '@/shared/ui/skeleton'
import { useFitRows } from '@/shared/ui/use-fit-rows'

type Tech = Schemas['TechnologyDto']
type Kind = Schemas['TechnologyRelationDto']['kind']
const KINDS: readonly Kind[] = ['runs_on', 'provided_by', 'implements', 'succeeds']

function EditDialog({
  tech,
  categories,
  onDone,
}: {
  tech: Tech
  categories: CategoryOption[]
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
        <Button
          type="button"
          variant="ghost"
          size="toolbar"
          className="shrink-0 whitespace-nowrap"
          disabled={tech.mergedInto !== null}
        >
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
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-muted">{t('category')}</span>
            <CategoryPicker categories={categories} value={category} onChange={setCategory} />
          </div>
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
        <Button
          type="button"
          variant="ghost"
          size="toolbar"
          className="shrink-0 whitespace-nowrap"
          disabled={tech.mergedInto !== null}
        >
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

/** 기술 간 관계 편집(FR-034): 나가는·들어오는 관계 목록, 추가·삭제 */
function RelationsDialog({ tech, onDone }: { tech: Tech; onDone: () => void }) {
  const t = useTranslations('taxonomy.technology.relations')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind>('runs_on')
  const [q, setQ] = useState('')
  const [target, setTarget] = useState<Tech | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const current = useQuery({
    queryKey: ['technologies', 'one', tech.id],
    enabled: open,
    queryFn: () => unwrap(api.GET('/api/v1/technologies/{id}', { params: { path: { id: tech.id } } })),
  })
  const results = useQuery({
    queryKey: ['technologies', 'relation-target', q.trim()],
    enabled: open && q.trim().length > 0,
    queryFn: () => unwrap(api.GET('/api/v1/technologies', { params: { query: { q: q.trim(), limit: 6 } } })),
  })
  const relations = current.data?.relations ?? tech.relations
  const done = () => {
    setError(null)
    void current.refetch()
    onDone()
  }
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/technologies/{id}/relations', {
          params: { path: { id: tech.id } },
          body: { toId: target?.id ?? '', kind, versionNote: note.trim() || null },
        }),
      ),
    onSuccess: () => {
      setTarget(null)
      setQ('')
      setNote('')
      done()
    },
    onError: (cause) => setError(problem(cause)),
  })
  const remove = useMutation({
    mutationFn: (relationId: string) =>
      unwrap(
        api.DELETE('/api/v1/technologies/{id}/relations/{relationId}', {
          params: { path: { id: tech.id, relationId } },
        }),
      ),
    onSuccess: done,
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="toolbar"
          className="shrink-0 whitespace-nowrap"
          disabled={tech.mergedInto !== null}
        >
          <Link2 aria-hidden strokeWidth={1.75} className="size-4" />
          {t('button')}
          {/* 건수가 없어도 자리를 잡아 행마다 버튼 위치가 맞게 한다 */}
          <span className="inline-block w-4 text-left text-xs text-muted tabular-nums">
            {tech.relations.length > 0 ? tech.relations.length : ''}
          </span>
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-lg font-black text-brand">
              {t('title', { name: tech.name })}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('close')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-sm leading-relaxed text-muted">{t('lead')}</Dialog.Description>
          {relations.length === 0 ? (
            <p className="text-sm text-muted">{t('empty')}</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-xl border bg-background">
              {relations.map((r) => (
                <li key={r.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="w-16 shrink-0 text-xs text-muted">{t(r.direction)}</span>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                    {t(`kinds.${r.kind}`)}
                  </span>
                  <span className="min-w-0 truncate font-medium">{r.technology.name}</span>
                  {r.versionNote ? (
                    <span className="truncate text-xs text-muted">{r.versionNote}</span>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="ml-auto"
                    aria-label={t('remove', { name: r.technology.name })}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(r.id)}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-3 border-t pt-4">
            <SpringDropdown
              size="sm"
              label={t('kind')}
              placeholder=""
              value={kind}
              options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
              onChange={setKind}
            />
            <SpringyInput label={t('target')} size="sm" value={q} onChange={(e) => setQ(e.target.value)} />
            {q.trim() ? (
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
            ) : null}
            <SpringyInput
              label={t('note')}
              size="sm"
              value={note}
              maxLength={100}
              placeholder={t('notePlaceholder')}
              onChange={(e) => setNote(e.target.value)}
            />
            {error ? <Alert tone="error">{error}</Alert> : null}
            <Button type="button" disabled={!target || add.isPending} onClick={() => add.mutate()}>
              <Plus aria-hidden className="size-4" />
              {t('add')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 기술 추가: 이름·별칭·기본 카테고리 */
function CreateDialog({ categories, onDone }: { categories: CategoryOption[]; onDone: () => void }) {
  const t = useTranslations('taxonomy.technology')
  const problem = useProblemMessage()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [aliases, setAliases] = useState('')
  const [category, setCategory] = useState('')
  const [error, setError] = useState<string | null>(null)
  const reset = () => {
    setName('')
    setAliases('')
    setCategory('')
    setError(null)
  }
  const create = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/technologies', {
          body: {
            name: name.trim(),
            aliases: aliases
              .split(',')
              .map((a) => a.trim())
              .filter(Boolean),
            defaultCategoryId: category,
          },
        }),
      ),
    onSuccess: () => {
      setOpen(false)
      reset()
      onDone()
    },
    onError: (cause) => setError(problem(cause)),
  })
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" size="toolbar" className="rounded-full">
          <Plus aria-hidden strokeWidth={2} className="size-4" />
          {t('create')}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-[2px]" />
        <Dialog.Content className="m-wipe-down fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-surface p-6 shadow-card focus:outline-none">
          <div className="flex items-start justify-between">
            <Dialog.Title className="text-lg font-black text-brand">{t('createTitle')}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('cancel')}>
                <X aria-hidden className="size-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="text-sm text-muted">{t('createLead')}</Dialog.Description>
          <SpringyInput
            label={t('name')}
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
          <SpringyInput label={t('aliases')} value={aliases} onChange={(e) => setAliases(e.target.value)} />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-muted">{t('category')}</span>
            <CategoryPicker categories={categories} value={category} onChange={setCategory} />
          </div>
          {error ? <Alert tone="error">{error}</Alert> : null}
          <Button
            type="button"
            disabled={create.isPending || !name.trim() || !category}
            onClick={() => create.mutate()}
          >
            {t('createSubmit')}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** 공유 기술 목록 관리(FR-003b, 관리자): 추가·편집·관계·병합. 화면 높이에 맞춘 페이지(docs/guides/loading-states.md) */
export function TechnologyTable({ categories }: { categories: CategoryOption[] }) {
  const t = useTranslations('taxonomy.technology')
  const problem = useProblemMessage()
  const client = useQueryClient()
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [page, setPage] = useState(1)
  const boxRef = useRef<HTMLDivElement>(null)
  const { limit, rowStyle } = useFitRows(boxRef, 'technologies')
  const pageSize = limit ?? 10
  const filters = `${q}|${includeInactive}|${page}`
  const list = useQuery({
    queryKey: ['technologies', 'admin', q, includeInactive, page, pageSize],
    enabled: limit !== null,
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/technologies', {
          params: { query: { ...(q ? { q } : {}), includeInactive, page, limit: pageSize } },
        }),
      ),
  })
  // 검색·페이지를 바꿀 때만 스켈레톤(행 수만 바뀌면 기존 행 유지)
  const shownFor = useRef(filters)
  if (list.data && !list.isPlaceholderData) shownFor.current = filters
  const loading =
    !list.isError &&
    (limit === null || list.isPending || (list.isPlaceholderData && shownFor.current !== filters))
  const refresh = () => client.invalidateQueries({ queryKey: ['technologies'] })
  const items = loading ? [] : (list.data?.items ?? [])
  const total = list.data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total > 0 ? (page - 1) * pageSize + 1 : 0
  const to = Math.min(total, page * pageSize)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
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
        <span className="ml-auto">
          <CreateDialog categories={categories} onDone={() => void refresh()} />
        </span>
      </div>
      <div ref={boxRef} className="overflow-hidden rounded-xl border bg-background lg:min-h-0 lg:flex-1">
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
              <th scope="col" className="w-[23rem] px-4" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <SkeletonRows
                rows={limit ?? 0}
                rowStyle={rowStyle}
                columns={[
                  'title',
                  { kind: 'text', className: 'hidden md:table-cell', widths: ['w-[96px]', 'w-[132px]'] },
                  { kind: 'text', widths: ['w-[40px]'] },
                  { kind: 'pill', widths: ['w-[180px]'] },
                ]}
              />
            ) : null}
            {items.map((tech) => (
              <tr key={tech.id} className="h-14 hover:bg-surface" style={rowStyle}>
                <td className="px-4">
                  <span className="block truncate font-medium">{tech.name}</span>
                  {tech.aliases.length > 0 ? (
                    <span className="block truncate text-xs text-muted">{tech.aliases.join(', ')}</span>
                  ) : null}
                </td>
                <td className="hidden truncate px-4 text-muted md:table-cell">
                  {categoryPath(categories, tech.defaultCategory.id) || tech.defaultCategory.label}
                </td>
                <td className="px-4 text-xs text-muted">
                  {tech.mergedInto
                    ? t('mergedInto', { name: tech.mergedInto.name })
                    : tech.active
                      ? t('active')
                      : t('inactive')}
                </td>
                <td className="px-4">
                  <span className="flex justify-end gap-1 whitespace-nowrap [&_button]:whitespace-nowrap">
                    <EditDialog tech={tech} categories={categories} onDone={() => void refresh()} />
                    <RelationsDialog tech={tech} onDone={() => void refresh()} />
                    <MergeDialog tech={tech} onDone={() => void refresh()} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading ? (
          <LoadingStatus />
        ) : list.error ? (
          <div className="px-4 py-6">
            <Alert tone="error">{problem(list.error)}</Alert>
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted">{t('empty')}</p>
        ) : null}
      </div>
      <ListFooter
        total={list.data ? total : null}
        totalLabel={t('total', { total })}
        rangeLabel={t('rangeShort', { from, to })}
        page={page}
        pageCount={pageCount}
        onChange={setPage}
      />
      <p className="text-xs text-muted">{t('note')}</p>
    </div>
  )
}
