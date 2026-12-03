'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, ClipboardList, History, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import { Toggle } from '@/shared/ui/toggle'
import { HistoryTab } from './history-tab'
import { panelClass } from './panel-styles'
import { ItemsTab, LineTab } from './publish-tabs'

type Template = Schemas['TemplateDto']
type Tab = 'items' | 'line' | 'history'
const TABS = [
  { key: 'items', icon: ClipboardList },
  { key: 'line', icon: Users },
  { key: 'history', icon: History },
] as const
const field =
  'w-full rounded-lg border border-transparent bg-transparent px-2 outline-none transition-colors hover:border-surface-2 focus-visible:border-primary focus-visible:bg-background disabled:hover:border-transparent'

export function TemplatePanel({ template, onChanged }: { template: Template; onChanged: () => void }) {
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
