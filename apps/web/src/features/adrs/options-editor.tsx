'use client'

import { ArrowDown, ArrowUp, CheckCircle2, Circle, Lock, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { LinesEditor } from './lines-editor'

export const OPTIONS_MAX = 10
export const OPTION_NAME_MAX = 120
export const OPTION_DESCRIPTION_MAX = 5000

/** 화면에서 다루는 대안. `key`는 화면 전용, `no`는 서버가 매긴 안정 번호(저장 후 생김) */
export interface DraftOption {
  key: string
  no?: number
  name: string
  description: string
  pros: string[]
  cons: string[]
}

export function newOptionKey() {
  return Math.random().toString(36).slice(2, 10)
}

/**
 * 검토한 대안 목록(004 FR-002). 대안마다 이름·설명·장단점을 적고 하나를 결정으로 고른다.
 * 개정 초안에서는 결정한 대안을 바꿀 수 없다(decision-locked, FR-013) — 바꾸려면 새 ADR로 대체.
 */
export function OptionsEditor({
  options,
  decisionKey,
  onChange,
  onDecide,
  disabled,
  locked,
}: {
  options: DraftOption[]
  decisionKey: string | null
  onChange: (next: DraftOption[]) => void
  onDecide: (key: string) => void
  disabled: boolean
  locked: boolean
}) {
  const t = useTranslations('adrs.editor.options')
  const update = (key: string, patch: Partial<DraftOption>) =>
    onChange(options.map((o) => (o.key === key ? { ...o, ...patch } : o)))
  const move = (index: number, by: number) => {
    const next = [...options]
    const [item] = next.splice(index, 1)
    if (!item) return
    next.splice(index + by, 0, item)
    onChange(next)
  }

  return (
    <section aria-labelledby="adr-options" className="flex flex-col gap-3">
      <div>
        <h2 id="adr-options" className="text-sm font-black text-brand">
          {t('label')}
        </h2>
        <p className="mt-1 text-xs text-muted">{t('hint')}</p>
      </div>
      {locked ? (
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <Lock aria-hidden className="size-3.5" />
          {t('locked')} {t('supersedeHint')}
        </p>
      ) : null}
      <ol className="flex flex-col gap-3">
        {options.map((option, index) => {
          const chosen = option.key === decisionKey
          const label = option.name || t('new')
          return (
            <li
              key={option.key}
              className={cn(
                'flex flex-col gap-3 rounded-2xl border bg-background p-4 transition-colors',
                chosen && 'border-st-accepted/60 bg-st-accepted/4 ring-1 ring-st-accepted/30',
              )}
            >
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-black text-muted tabular-nums">
                  {option.no ?? index + 1}
                </span>
                <input
                  value={option.name}
                  maxLength={OPTION_NAME_MAX}
                  disabled={disabled}
                  placeholder={t('name')}
                  aria-label={`${t('name')} ${index + 1}`}
                  onChange={(event) => update(option.key, { name: event.target.value })}
                  className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm font-bold focus:border-primary focus:outline-none disabled:bg-surface"
                />
                <button
                  type="button"
                  aria-pressed={chosen}
                  disabled={disabled || locked || !option.name.trim()}
                  onClick={() => onDecide(option.key)}
                  className={cn(
                    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed',
                    chosen
                      ? 'border-st-accepted bg-st-accepted/15 text-st-accepted'
                      : 'bg-background text-muted hover:bg-surface-2 disabled:opacity-50',
                  )}
                >
                  {chosen ? (
                    <CheckCircle2 aria-hidden className="size-4" />
                  ) : (
                    <Circle aria-hidden className="size-4" />
                  )}
                  {chosen ? t('chosen') : t('choose')}
                </button>
                {disabled ? null : (
                  <span className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={t('moveUp', { name: label })}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 disabled:opacity-30"
                    >
                      <ArrowUp aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('moveDown', { name: label })}
                      disabled={index === options.length - 1}
                      onClick={() => move(index, 1)}
                      className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 disabled:opacity-30"
                    >
                      <ArrowDown aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('remove', { name: label })}
                      disabled={locked && chosen}
                      onClick={() => onChange(options.filter((o) => o.key !== option.key))}
                      className="grid size-8 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-30"
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </span>
                )}
              </div>
              <textarea
                value={option.description}
                maxLength={OPTION_DESCRIPTION_MAX}
                disabled={disabled}
                rows={2}
                placeholder={t('description')}
                aria-label={`${t('description')} ${index + 1}`}
                onChange={(event) => update(option.key, { description: event.target.value })}
                className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-[13px] leading-6 focus:border-primary focus:outline-none disabled:bg-surface"
              />
              <div className="grid gap-4 md:grid-cols-2">
                <LinesEditor
                  compact
                  tone="positive"
                  label={t('pros')}
                  value={option.pros}
                  disabled={disabled}
                  placeholder={t('placeholder')}
                  addLabel={t('addPro')}
                  removeLabel={(i) => t('removeLine', { label: t('pros'), n: i + 1 })}
                  onChange={(pros) => update(option.key, { pros })}
                />
                <LinesEditor
                  compact
                  tone="negative"
                  label={t('cons')}
                  value={option.cons}
                  disabled={disabled}
                  placeholder={t('placeholder')}
                  addLabel={t('addCon')}
                  removeLabel={(i) => t('removeLine', { label: t('cons'), n: i + 1 })}
                  onChange={(cons) => update(option.key, { cons })}
                />
              </div>
            </li>
          )
        })}
      </ol>
      {disabled || options.length >= OPTIONS_MAX ? null : (
        <button
          type="button"
          onClick={() =>
            onChange([...options, { key: newOptionKey(), name: '', description: '', pros: [], cons: [] }])
          }
          className="inline-flex h-10 w-fit items-center gap-1.5 rounded-full border border-dashed px-4 text-sm font-bold text-link hover:border-primary hover:bg-primary/6"
        >
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </button>
      )}
    </section>
  )
}
