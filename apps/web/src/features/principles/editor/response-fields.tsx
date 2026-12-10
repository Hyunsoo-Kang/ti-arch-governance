'use client'

import { RESPONSE_LIMITS } from '@tig/rules'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { cn } from '@/shared/lib/cn'
import type { RequirementResponse } from '../body/body-model'
import { Count, TextBox } from './field-parts'

type Row = Record<string, string>

const iconButton =
  'grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30'

const cellClass =
  'min-h-9 w-full resize-none bg-transparent py-1.5 text-[15px] leading-6 [field-sizing:content] placeholder:text-muted/70 focus:outline-none disabled:opacity-60'

/** 두 칸(제목·설명, 위험·대응) 행 목록. 순서 바꾸기·지우기는 단추로 한다 */
function PairList<K extends string>({
  label,
  keys,
  placeholders,
  items,
  onChange,
  disabled,
}: {
  label: string
  keys: readonly [K, K]
  placeholders: [string, string]
  items: Record<K, string>[]
  onChange: (items: Record<K, string>[]) => void
  disabled: boolean
}) {
  const t = useTranslations('principles.editor.v2.list')
  const id = useId()
  const [first, second] = keys
  const blank = { [first]: '', [second]: '' } as Record<K, string>
  const rows = items.length > 0 ? items : [blank]
  const full = rows.length >= RESPONSE_LIMITS.rows
  const filled = items.filter((r) => (r as Row)[first]?.trim() || (r as Row)[second]?.trim()).length
  const set = (i: number, key: K, value: string) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)))
  const move = (i: number, step: -1 | 1) => {
    const j = i + step
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j] ?? blank, next[i] ?? blank]
    onChange(next)
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-describedby={`${id}-limit`}>
      <legend className="mb-2 flex w-full items-center gap-2 text-sm font-bold text-foreground">
        {label}
        <span id={`${id}-limit`} className="ml-auto text-[11px] font-medium text-muted tabular-nums">
          {t('limit', { count: filled, max: RESPONSE_LIMITS.rows })}
        </span>
      </legend>
      <ol className="flex flex-col gap-2">
        {rows.map((row, i) => {
          const name = t('item', { label, n: i + 1 })
          const a = (row as Row)[first] ?? ''
          const b = (row as Row)[second] ?? ''
          const phantom = rows.length === 1 && !a && !b
          return (
            <li
              key={i}
              className="flex items-start gap-2 rounded-xl border bg-background py-1.5 pr-1.5 pl-3 transition-colors focus-within:border-primary"
            >
              <span
                aria-hidden
                className="grid h-9 w-6 shrink-0 place-items-center font-mono text-xs font-bold text-link tabular-nums"
              >
                {i + 1}
              </span>
              <div className="grid min-w-0 flex-1 divide-y sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:divide-x sm:divide-y-0">
                <div className="flex min-w-0 flex-col pr-3 max-sm:pb-1">
                  <textarea
                    aria-label={`${name} ${placeholders[0]}`}
                    rows={1}
                    value={a}
                    maxLength={RESPONSE_LIMITS.title}
                    disabled={disabled}
                    placeholder={i === 0 ? placeholders[0] : undefined}
                    onChange={(event) => set(i, first, event.target.value)}
                    className={cn(cellClass, 'font-bold')}
                  />
                  {a.length >= RESPONSE_LIMITS.title * 0.8 ? (
                    <span className="self-end">
                      <Count id={`${id}-a-${i}`} used={a.length} max={RESPONSE_LIMITS.title} />
                    </span>
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-col sm:pl-3 max-sm:pt-1">
                  <textarea
                    aria-label={`${name} ${placeholders[1]}`}
                    rows={1}
                    value={b}
                    maxLength={RESPONSE_LIMITS.detail}
                    disabled={disabled}
                    placeholder={i === 0 ? placeholders[1] : undefined}
                    onChange={(event) => set(i, second, event.target.value)}
                    className={cellClass}
                  />
                  {b.length >= RESPONSE_LIMITS.detail * 0.8 ? (
                    <span className="self-end">
                      <Count id={`${id}-b-${i}`} used={b.length} max={RESPONSE_LIMITS.detail} />
                    </span>
                  ) : null}
                </div>
              </div>
              {disabled ? null : (
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    disabled={i === 0}
                    aria-label={t('moveUp', { label, n: i + 1 })}
                    onClick={() => move(i, -1)}
                    className={iconButton}
                  >
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={i === rows.length - 1}
                    aria-label={t('moveDown', { label, n: i + 1 })}
                    onClick={() => move(i, 1)}
                    className={iconButton}
                  >
                    <ArrowDown aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={phantom}
                    aria-label={t('remove', { label, n: i + 1 })}
                    onClick={() => onChange(rows.filter((_, j) => j !== i))}
                    className={cn(iconButton, 'hover:text-danger')}
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {disabled ? null : (
        <button
          type="button"
          disabled={full}
          aria-label={t('addLabel', { label })}
          onClick={() => onChange([...rows, blank])}
          className="inline-flex h-8 w-fit items-center gap-1.5 rounded-full border border-dashed px-3 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-40"
        >
          <Plus aria-hidden className="size-3.5" />
          {t('add')}
        </button>
      )}
    </fieldset>
  )
}

/** 요구사항 원칙의 대응 전략(061): 목표 한 줄, 전략·Task(제목·설명), 위험과 대응 */
export function ResponseFields({
  value,
  onChange,
  disabled,
}: {
  value: RequirementResponse
  onChange: (value: RequirementResponse) => void
  disabled: boolean
}) {
  const t = useTranslations('principles.editor.v2.sections.response')
  return (
    <>
      <TextBox
        label={t('goal')}
        value={value.goal}
        max={RESPONSE_LIMITS.goal}
        rows={1}
        placeholder={t('goalPlaceholder')}
        disabled={disabled}
        onChange={(goal) => onChange({ ...value, goal })}
      />
      <PairList
        label={t('strategies')}
        keys={['title', 'detail'] as const}
        placeholders={[t('strategyTitle'), t('strategyDetail')]}
        items={value.strategies}
        disabled={disabled}
        onChange={(strategies) => onChange({ ...value, strategies })}
      />
      <PairList
        label={t('tasks')}
        keys={['title', 'detail'] as const}
        placeholders={[t('taskTitle'), t('taskDetail')]}
        items={value.tasks}
        disabled={disabled}
        onChange={(tasks) => onChange({ ...value, tasks })}
      />
      <PairList
        label={t('risks')}
        keys={['risk', 'mitigation'] as const}
        placeholders={[t('risk'), t('mitigation')]}
        items={value.risks}
        disabled={disabled}
        onChange={(risks) => onChange({ ...value, risks })}
      />
    </>
  )
}
