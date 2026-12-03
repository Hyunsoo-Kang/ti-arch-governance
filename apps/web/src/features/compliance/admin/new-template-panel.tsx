'use client'

import type { Schemas } from '@tig/api-client'
import { ClipboardList, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { panelClass } from './panel-styles'
import { blankItem, ItemsEditor, itemsInput, itemsValid, newKey, ThresholdGauge } from './template-items'
import { type DraftStage, StagesEditor, stagesInput, stagesValid } from './template-stages'

type Template = Schemas['TemplateDto']
const NEW_TABS = ['items', 'line'] as const

export function NewTemplatePanel({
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
