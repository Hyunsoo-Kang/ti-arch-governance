'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, ClipboardList, History, Plus, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { formatKstDate } from '@/shared/lib/datetime'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { SkeletonList } from '@/shared/ui/skeleton'
import {
  blankItem,
  ItemsEditor,
  itemsDraftOf,
  itemsInput,
  itemsSignature,
  itemsValid,
  newKey,
  ThresholdGauge,
} from './template-items'
import {
  type DraftStage,
  PublishBar,
  StagesEditor,
  stagesDraftOf,
  stagesInput,
  stagesSignature,
  stagesValid,
} from './template-stages'
import { Toggle } from './toggle'

type Template = Schemas['TemplateDto']
type Tab = 'items' | 'line' | 'history'
const TABS = [
  { key: 'items', icon: ClipboardList },
  { key: 'line', icon: Users },
  { key: 'history', icon: History },
] as const
const NEW = '__new__'
const NEW_TABS = ['items', 'line'] as const

/** 평가표 관리(T076, US9): 왼쪽 평가표 목록, 오른쪽 고른 평가표의 항목·결재선 틀·버전 이력 */
export function TemplatesAdmin({
  initial,
  initialTemplateId,
}: {
  initial: Template[]
  initialTemplateId?: string
}) {
  const t = useTranslations('compliance.admin')
  const queryClient = useQueryClient()
  const templates = useQuery({
    queryKey: ['cmp-templates'],
    initialData: initial,
    queryFn: () => unwrap(api.GET('/api/v1/compliance/templates')),
  })
  const list = templates.data
  const [selectedId, setSelectedId] = useState<string | null>(
    (initialTemplateId && initial.some((tpl) => tpl.id === initialTemplateId) ? initialTemplateId : null) ??
      initial[0]?.id ??
      (initial.length === 0 ? NEW : null),
  )
  const selected = list.find((tpl) => tpl.id === selectedId) ?? null
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['cmp-templates'] })
  const select = (id: string) => {
    setSelectedId(id)
    const url = new URL(window.location.href)
    if (id === NEW) url.searchParams.delete('template')
    else url.searchParams.set('template', id)
    window.history.replaceState(null, '', `${url.pathname}${url.search}`)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <nav aria-label={t('list')} className="flex flex-col gap-2 lg:sticky lg:top-20 lg:self-start">
        <button
          type="button"
          aria-current={selectedId === NEW ? 'true' : undefined}
          onClick={() => select(NEW)}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-3 text-sm font-black transition-colors',
            selectedId === NEW
              ? 'border-primary text-brand'
              : 'text-muted hover:border-primary/50 hover:text-brand',
          )}
        >
          <Plus aria-hidden className="size-4" />
          {t('new')}
        </button>
        {list.length === 0 ? <p className="p-3 text-xs text-muted">{t('empty')}</p> : null}
        <ol className="relative flex flex-col gap-1.5">
          <span aria-hidden className="absolute top-4 bottom-4 left-[19px] w-0.5 bg-surface-2" />
          {list.map((tpl, i) => {
            const on = tpl.id === selectedId
            return (
              <li
                key={tpl.id}
                className="relative animate-in fade-in slide-in-from-left-2"
                style={{ animationDelay: `${i * 50}ms`, animationFillMode: 'both' }}
              >
                <button
                  type="button"
                  aria-current={on ? 'true' : undefined}
                  onClick={() => select(tpl.id)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-2xl p-2 text-left transition-all duration-300 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                    on ? 'bg-surface shadow-card' : 'hover:bg-surface/60',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'relative z-10 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-all duration-300',
                      on ? 'scale-110 border-primary bg-primary' : 'border-surface-2 bg-background',
                      !tpl.active && 'border-dashed',
                    )}
                  >
                    {on ? <span className="size-2 rounded-full bg-white" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        'block truncate text-sm font-black',
                        on ? 'text-brand' : 'text-foreground',
                        !tpl.active && 'text-muted line-through decoration-1',
                      )}
                    >
                      {tpl.name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
                      <span className="font-mono">{t('version', { n: tpl.version.versionNo })}</span>
                      <span>{t('itemsCount', { n: tpl.version.items.length })}</span>
                      <span>{t('stagesCount', { n: tpl.approvalLine.stages.length })}</span>
                      {!tpl.active ? <span className="font-bold">{t('inactive')}</span> : null}
                    </span>
                    {tpl.groundChanged ? (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-st-needs/14 px-2 py-0.5 text-[11px] font-bold text-st-needs">
                        <AlertTriangle aria-hidden className="size-3" />
                        {t('groundChanged')}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="min-w-0">
        {selectedId === NEW ? (
          <NewTemplatePanel
            onCreated={(created) => {
              queryClient.setQueryData<Template[]>(['cmp-templates'], (old) => [...(old ?? []), created])
              select(created.id)
              void refresh()
            }}
            onCancel={list[0] ? () => select(list[0]?.id ?? NEW) : undefined}
          />
        ) : selected ? (
          <TemplatePanel
            key={`${selected.id}:${selected.version.versionNo}:${selected.approvalLine.versionNo}`}
            template={selected}
            onChanged={() => void refresh()}
          />
        ) : null}
      </div>
    </div>
  )
}

const panelClass =
  'flex min-w-0 flex-col gap-6 rounded-3xl border bg-surface p-4 shadow-card animate-in fade-in slide-in-from-bottom-2 sm:p-6'
const field =
  'w-full rounded-lg border border-transparent bg-transparent px-2 outline-none transition-colors hover:border-surface-2 focus-visible:border-primary focus-visible:bg-background disabled:hover:border-transparent'

function TemplatePanel({ template, onChanged }: { template: Template; onChanged: () => void }) {
  const t = useTranslations('compliance.admin')
  const problem = useProblemMessage()
  const [tab, setTab] = useState<Tab>('items')
  const [name, setName] = useState(template.name)
  const [description, setDescription] = useState(template.description ?? '')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function patch(body: { name?: string; description?: string | null; active?: boolean }) {
    setError(null)
    try {
      await unwrap(
        api.PATCH('/api/v1/compliance/templates/{id}', { params: { path: { id: template.id } }, body }),
      )
      setNotice(t('saved'))
      onChanged()
    } catch (cause) {
      setError(problem(cause))
      setName(template.name)
      setDescription(template.description ?? '')
    }
  }

  return (
    <section aria-labelledby="cmp-template-name" className={panelClass}>
      <div className="flex flex-wrap items-start gap-4">
        <span
          aria-hidden
          className={cn(
            'grid size-14 shrink-0 place-items-center rounded-2xl text-white shadow-card',
            template.active ? 'bg-[linear-gradient(135deg,#0f2a86,#2a63d8)]' : 'bg-muted/60',
          )}
        >
          <ClipboardList className="size-6" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <input
            id="cmp-template-name"
            aria-label={t('name')}
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => {
              if (name.trim() && name.trim() !== template.name) void patch({ name: name.trim() })
              else setName(template.name)
            }}
            className={cn(field, 'h-10 text-2xl font-black text-brand')}
          />
          <input
            aria-label={t('description')}
            placeholder={t('descriptionPlaceholder')}
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            onBlur={() => {
              if (description.trim() !== (template.description ?? ''))
                void patch({ description: description.trim() || null })
            }}
            className={cn(field, 'h-8 text-sm text-muted')}
          />
        </div>
        <label
          className="inline-flex h-9 items-center gap-2 rounded-full border bg-background px-3 text-xs font-bold text-muted"
          title={t('activeHint')}
        >
          {t('active')}
          <Toggle on={template.active} label={t('active')} onChange={(active) => void patch({ active })} />
        </label>
      </div>
      {notice && !error ? (
        <p role="status" className="-mt-4 text-xs text-st-accepted">
          {notice}
        </p>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {template.groundChanged ? (
        <div
          role="note"
          className="flex items-start gap-2 rounded-2xl border border-st-needs/40 bg-st-needs/10 px-4 py-3 text-sm"
        >
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-st-needs" />
          {t('groundChangedBanner')}
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label={t('tabs.label')}
        className="relative flex w-fit max-w-full rounded-full bg-surface-2 p-1"
      >
        <span
          aria-hidden
          className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full bg-background shadow transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)]"
          style={{ transform: `translateX(${TABS.findIndex((x) => x.key === tab) * 100}%)` }}
        />
        {TABS.map(({ key, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`cmp-tab-${key}`}
            aria-selected={tab === key}
            aria-controls="cmp-tabpanel"
            onClick={() => setTab(key)}
            className={cn(
              'relative z-10 inline-flex h-9 w-28 items-center justify-center gap-1.5 rounded-full text-sm font-black transition-colors sm:w-36',
              tab === key ? 'text-brand' : 'text-muted hover:text-foreground',
            )}
          >
            <Icon aria-hidden className="size-4" />
            {t(`tabs.${key}`)}
            {key !== 'history' ? (
              <span className="hidden font-mono text-[11px] font-bold text-muted sm:inline">
                {t('version', {
                  n: key === 'items' ? template.version.versionNo : template.approvalLine.versionNo,
                })}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div id="cmp-tabpanel" role="tabpanel" aria-labelledby={`cmp-tab-${tab}`} className="min-w-0">
        {tab === 'items' ? (
          <ItemsTab template={template} onPublished={onChanged} />
        ) : tab === 'line' ? (
          <LineTab template={template} onPublished={onChanged} />
        ) : (
          <HistoryTab template={template} />
        )}
      </div>
    </section>
  )
}

function ItemsTab({ template, onPublished }: { template: Template; onPublished: () => void }) {
  const t = useTranslations('compliance.admin.publish')
  const problem = useProblemMessage()
  const [items, setItems] = useState(() => itemsDraftOf(template.version))
  const [threshold, setThreshold] = useState(template.version.passThreshold)
  const base = itemsSignature(itemsDraftOf(template.version))
  const dirty = itemsSignature(items) !== base || threshold !== template.version.passThreshold
  const valid = itemsValid(items)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const next = template.version.versionNo + 1

  async function publish() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/compliance/templates/{id}/versions', {
          params: { path: { id: template.id } },
          body: { items: itemsInput(items), passThreshold: threshold },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onPublished()
      }, 900)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <ThresholdGauge value={threshold} disabled={false} onChange={setThreshold} />
      <ItemsEditor items={items} disabled={false} onChange={setItems} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <PublishBar
        dirty={dirty}
        state={state}
        disabled={!dirty || !valid || state !== 'idle'}
        label={t('as', { n: next })}
        successLabel={t('publishing')}
        message={
          state === 'success'
            ? t('published', { n: next })
            : dirty
              ? valid
                ? t('unpublished')
                : t('invalid')
              : t('upToDate')
        }
        onPublish={() => void publish()}
      />
    </div>
  )
}

function LineTab({ template, onPublished }: { template: Template; onPublished: () => void }) {
  const t = useTranslations('compliance.admin.publish')
  const problem = useProblemMessage()
  const [stages, setStages] = useState(() => stagesDraftOf(template.approvalLine))
  const dirty = stagesSignature(stages) !== stagesSignature(stagesDraftOf(template.approvalLine))
  const valid = stagesValid(stages)
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const next = template.approvalLine.versionNo + 1

  async function publish() {
    setState('loading')
    setError(null)
    try {
      await unwrap(
        api.POST('/api/v1/compliance/templates/{id}/approval-line', {
          params: { path: { id: template.id } },
          body: { stages: stagesInput(stages) },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onPublished()
      }, 900)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <StagesEditor stages={stages} disabled={false} onChange={setStages} />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <PublishBar
        dirty={dirty}
        state={state}
        disabled={!dirty || !valid || state !== 'idle'}
        label={t('as', { n: next })}
        successLabel={t('publishing')}
        message={state === 'success' ? t('published', { n: next }) : dirty ? t('unpublished') : t('upToDate')}
        onPublish={() => void publish()}
      />
    </div>
  )
}

/** 버전 이력: 항목 버전을 시간 순 가지로 그리고, 고르면 그 버전 항목을 읽기 전용으로 보여 준다 */
function HistoryTab({ template }: { template: Template }) {
  const t = useTranslations('compliance.admin.history')
  const tv = useTranslations('compliance.admin')
  const problem = useProblemMessage()
  const versions = [...template.versions].sort((a, b) => b.versionNo - a.versionNo)
  const [picked, setPicked] = useState(template.version.versionNo)
  const version = useQuery({
    queryKey: ['cmp-template-version', template.id, picked],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/compliance/templates/{id}', {
          params: { path: { id: template.id }, query: { versionNo: picked } },
        }),
      ),
  })
  return (
    <div className="grid gap-6 md:grid-cols-[12rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-black text-brand">{t('title')}</h3>
        <ol className="relative flex flex-col gap-1">
          <span aria-hidden className="absolute top-3 bottom-3 left-[11px] w-0.5 bg-surface-2" />
          {versions.map((v) => {
            const on = v.versionNo === picked
            return (
              <li key={v.versionNo} className="relative">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(v.versionNo)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                    on ? 'bg-background shadow' : 'hover:bg-background/60',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'relative z-10 size-3.5 shrink-0 rounded-full border-2 transition-all duration-300',
                      on ? 'scale-125 border-primary bg-primary' : 'border-muted/50 bg-surface',
                    )}
                  />
                  <span className="font-mono text-sm font-black text-foreground">
                    {tv('version', { n: v.versionNo })}
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-muted">
                    {formatKstDate(v.createdAt)}
                  </span>
                  {v.versionNo === template.version.versionNo ? (
                    <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-black text-brand">
                      {t('current')}
                    </span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ol>
        <p className="text-xs text-muted">{t('lineVersion', { n: template.approvalLine.versionNo })}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {version.isPending ? (
          <SkeletonList rows={4} itemClassName="h-16 p-3" />
        ) : version.error ? (
          <Alert tone="error">{problem(version.error)}</Alert>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-black text-brand">
                {t('viewing', { n: version.data.version.versionNo })}
              </h3>
              <span className="text-xs text-muted">
                {t('threshold', { value: version.data.version.passThreshold / 10 })}
              </span>
            </div>
            <ItemsEditor
              key={version.data.version.versionNo}
              items={itemsDraftOf(version.data.version)}
              disabled
              onChange={() => undefined}
            />
          </>
        )}
      </div>
    </div>
  )
}

/** 새 평가표: 이름·설명·항목·기준값·결재선 틀을 한 번에 v1으로 만든다 */
function NewTemplatePanel({
  onCreated,
  onCancel,
}: {
  onCreated: (template: Template) => void
  onCancel: (() => void) | undefined
}) {
  const t = useTranslations('compliance.admin')
  const tc = useTranslations('compliance.admin.create')
  const tl = useTranslations('compliance.admin.line')
  const problem = useProblemMessage()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [items, setItems] = useState(() => [blankItem()])
  const [threshold, setThreshold] = useState(900)
  const [stages, setStages] = useState<DraftStage[]>(() => [
    { key: newKey('s'), name: tl('defaultStage'), area: null },
  ])
  const [tab, setTab] = useState<'items' | 'line'>('items')
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const valid = name.trim().length > 0 && itemsValid(items) && stagesValid(stages)

  async function create() {
    setState('loading')
    setError(null)
    try {
      const created = await unwrap(
        api.POST('/api/v1/compliance/templates', {
          body: {
            name: name.trim(),
            description: description.trim() || null,
            items: itemsInput(items),
            passThreshold: threshold,
            stages: stagesInput(stages),
          },
        }),
      )
      setState('success')
      window.setTimeout(() => {
        setState('idle')
        onCreated(created)
      }, 800)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <section aria-labelledby="cmp-new-template" className={panelClass}>
      <div>
        <p className="text-[11px] font-black tracking-[0.3em] text-link">NEW</p>
        <h2 id="cmp-new-template" className="mt-1 text-2xl font-black text-brand">
          {tc('title')}
        </h2>
        <p className="mt-1 text-sm text-muted">{tc('lead')}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          {t('name')}
          <input
            autoFocus
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-11 rounded-lg border bg-background px-3 text-[15px] font-normal outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          {t('description')}
          <input
            maxLength={500}
            placeholder={t('descriptionPlaceholder')}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="h-11 rounded-lg border bg-background px-3 text-[15px] font-normal outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15"
          />
        </label>
      </div>
      <div
        role="tablist"
        aria-label={t('tabs.label')}
        className="relative flex w-fit rounded-full bg-surface-2 p-1"
      >
        <span
          aria-hidden
          className={cn(
            'absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-background shadow transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)]',
            tab === 'line' ? 'translate-x-full' : 'translate-x-0',
          )}
        />
        {NEW_TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`cmp-new-tab-${key}`}
            aria-selected={tab === key}
            aria-controls="cmp-new-tabpanel"
            onClick={() => setTab(key)}
            className={cn(
              'relative z-10 inline-flex h-9 w-32 items-center justify-center gap-1.5 rounded-full text-sm font-black transition-colors',
              tab === key ? 'text-brand' : 'text-muted hover:text-foreground',
            )}
          >
            {key === 'items' ? (
              <ClipboardList aria-hidden className="size-4" />
            ) : (
              <Users aria-hidden className="size-4" />
            )}
            {t(`tabs.${key}`)}
          </button>
        ))}
      </div>
      <div id="cmp-new-tabpanel" role="tabpanel" aria-labelledby={`cmp-new-tab-${tab}`} className="min-w-0">
        {tab === 'items' ? (
          <div className="flex flex-col gap-5">
            <ThresholdGauge value={threshold} disabled={false} onChange={setThreshold} />
            <ItemsEditor items={items} disabled={false} onChange={setItems} />
          </div>
        ) : (
          <StagesEditor stages={stages} disabled={false} onChange={setStages} />
        )}
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {!valid ? <span className="mr-auto text-xs text-muted">{tc('invalid')}</span> : null}
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-full border px-4 text-sm font-bold text-muted hover:bg-surface-2"
          >
            {tc('cancel')}
          </button>
        ) : null}
        <div className="w-44">
          <LoadingButton
            type="button"
            state={state}
            successLabel={tc('creating')}
            disabled={!valid || state !== 'idle'}
            onClick={() => void create()}
          >
            {tc('submit')}
          </LoadingButton>
        </div>
      </div>
    </section>
  )
}
