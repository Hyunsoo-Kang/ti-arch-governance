'use client'

import type { Schemas } from '@tig/api-client'
import { Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import type { LoadingState } from '@/shared/ui/motion/loading-button'
import { PublishBar } from './checklist-editor'
import { AREAS as AREA_CODES, type Area as AreaCode } from '@/shared/lib/areas'

type Version = Schemas['ApprovalLineVersionDto']
type Area = AreaCode | null
const AREAS: readonly Area[] = [null, ...AREA_CODES]

interface DraftStage {
  key: string
  name: string
  area: Area
}

let seq = 0
const draftOf = (version: Version | null): DraftStage[] =>
  (version?.stages ?? []).map((s) => ({ key: `s${s.order}-${++seq}`, name: s.name, area: s.area }))
const signature = (stages: DraftStage[]) => JSON.stringify(stages.map((s) => [s.name.trim(), s.area]))

/** 1~5단계 */
export function ApprovalLineEditor({
  gateId,
  initial,
  canEdit,
  onPublished,
}: {
  gateId: string
  initial: Version | null
  canEdit: boolean
  onPublished: (version: Version) => void
}) {
  const t = useTranslations('reviews.admin')
  const ts = useTranslations('reviews.stage')
  const problem = useProblemMessage()
  const [stages, setStages] = useState(() => draftOf(initial))
  const [base, setBase] = useState(() => signature(draftOf(initial)))
  const [state, setState] = useState<LoadingState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const dirty = signature(stages) !== base
  const valid = stages.length >= 1 && stages.length <= 5 && stages.every((s) => s.name.trim())
  const areaLabel = (a: Area) => a ?? ts('anyArea')
  const update = (key: string, patch: Partial<DraftStage>) =>
    setStages((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)))

  async function publish() {
    setState('loading')
    setError(null)
    try {
      const version = await unwrap(
        api.POST('/api/v1/review-gates/{gateId}/approval-line', {
          params: { path: { gateId } },
          body: { stages: stages.map((s) => ({ name: s.name.trim(), area: s.area })) },
        }),
      )
      const next = draftOf(version)
      setStages(next)
      setBase(signature(next))
      setState('success')
      setNotice(t('published', { n: version.versionNo }))
      onPublished(version)
      window.setTimeout(() => setState('idle'), 1200)
    } catch (cause) {
      setState('idle')
      setError(problem(cause))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <ol
        aria-label={t('linePreview')}
        className="relative grid rounded-2xl border bg-background px-2 pt-5 pb-4"
        style={{ gridTemplateColumns: `repeat(${Math.max(stages.length, 1)}, minmax(0, 1fr))` }}
      >
        {stages.map((stage, index) => (
          <li
            key={stage.key}
            className="relative flex flex-col items-center px-1 text-center animate-in fade-in zoom-in-95"
          >
            {index < stages.length - 1 ? (
              <span
                aria-hidden
                className="absolute top-5 left-1/2 h-0.5 w-full bg-gradient-to-r from-primary to-primary/40"
              />
            ) : null}
            <span className="relative z-10 grid size-10 place-items-center rounded-full bg-primary text-sm font-black text-white shadow-card">
              {index + 1}
            </span>
            <span className="mt-2 max-w-full truncate text-[13px] font-black text-brand">
              {stage.name || '—'}
            </span>
            <span className="text-[11px] text-muted">{areaLabel(stage.area)}</span>
          </li>
        ))}
      </ol>

      <ol className="flex flex-col gap-2">
        {stages.map((stage, index) => (
          <li
            key={stage.key}
            className="flex flex-wrap items-center gap-3 rounded-2xl border bg-background p-3"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-black text-brand">
              {index + 1}
            </span>
            <input
              aria-label={`${index + 1}. ${t('stageName')}`}
              placeholder={t('stageName')}
              maxLength={40}
              disabled={!canEdit}
              value={stage.name}
              onChange={(event) => update(stage.key, { name: event.target.value })}
              className={cn(
                'h-9 min-w-40 flex-1 rounded-lg border bg-surface px-3 text-[13px] font-bold outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60',
                !stage.name.trim() && 'border-st-needs/60',
              )}
            />
            <div
              role="radiogroup"
              aria-label={`${index + 1}. ${t('stageArea')}`}
              className="flex rounded-full bg-surface-2 p-0.5"
            >
              {AREAS.map((area) => {
                const on = stage.area === area
                return (
                  <button
                    key={area ?? 'any'}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!canEdit}
                    onClick={() => update(stage.key, { area })}
                    className={cn(
                      'h-7 rounded-full px-3 text-[11px] font-black transition-all duration-200',
                      on ? 'bg-background text-brand shadow' : 'text-muted hover:text-foreground',
                    )}
                  >
                    {areaLabel(area)}
                  </button>
                )
              })}
            </div>
            {canEdit && stages.length > 1 ? (
              <button
                type="button"
                aria-label={t('removeStage', { n: index + 1 })}
                onClick={() => setStages((list) => list.filter((s) => s.key !== stage.key))}
                className="grid size-7 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger"
              >
                <X aria-hidden className="size-4" />
              </button>
            ) : null}
          </li>
        ))}
      </ol>
      {canEdit && stages.length < 5 ? (
        <button
          type="button"
          onClick={() => setStages((list) => [...list, { key: `n${++seq}`, name: '', area: null }])}
          className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-3 text-sm font-black text-muted transition-colors hover:border-primary/50 hover:text-brand"
        >
          <Plus aria-hidden className="size-4" />
          {t('addStage')}
        </button>
      ) : null}
      <p className="text-xs text-muted">{t('lineHint')}</p>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {canEdit ? (
        <PublishBar
          dirty={dirty}
          state={state}
          disabled={!dirty || !valid}
          next={(initial?.versionNo ?? 0) + 1}
          notice={dirty ? null : notice}
          onPublish={() => void publish()}
        />
      ) : null}
    </div>
  )
}
