'use client'

import { ArrowDown, ArrowUp, Check, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useId, useRef } from 'react'
import { cn } from '@/shared/lib/cn'
import { LIMITS, type ListKey } from './actionable-draft'
import { Count } from './field-parts'

const MARKERS: Record<ListKey, (i: number) => ReactNode> = {
  benefits: () => <Sparkles aria-hidden strokeWidth={1.75} className="size-4 text-link" />,
  dos: () => <Check aria-hidden strokeWidth={2.75} className="size-4 text-st-accepted" />,
  donts: () => <X aria-hidden strokeWidth={2.75} className="size-4 text-st-rejected" />,
  checks: (i) => (
    <span aria-hidden className="font-mono text-xs font-bold text-link tabular-nums">
      Q{i + 1}
    </span>
  ),
}

/**
 * 목록 구역 입력. 비어 있으면 빈 칸 하나를 보여 바로 쓸 수 있게 하고, Enter로 다음 항목을 더한다(한글 조합 중에는 무시).
 * 순서 바꾸기·지우기는 단추로 하며 옮긴 뒤에도 같은 단추에 초점을 둔다.
 */
export function ListField({
  kind,
  label,
  placeholder,
  items,
  onChange,
  error,
  disabled,
  required = false,
}: {
  kind: ListKey
  label: string
  placeholder: string
  items: string[]
  onChange: (items: string[]) => void
  error?: string | undefined
  disabled: boolean
  required?: boolean
}) {
  const t = useTranslations('principles.editor.v2.list')
  const id = useId()
  const refs = useRef<(HTMLTextAreaElement | null)[]>([])
  const rows = items.length > 0 ? items : ['']
  const full = rows.length >= LIMITS.items
  const focus = (target: () => HTMLElement | null | undefined) =>
    requestAnimationFrame(() => target()?.focus())

  const insertAfter = (i: number) => {
    if (full) return
    onChange([...rows.slice(0, i + 1), '', ...rows.slice(i + 1)])
    focus(() => refs.current[i + 1])
  }
  const remove = (i: number) => {
    onChange(rows.filter((_, j) => j !== i))
    focus(() => refs.current[Math.max(0, i - 1)])
  }
  const move = (i: number, step: -1 | 1) => {
    const j = i + step
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[i], next[j]] = [next[j] ?? '', next[i] ?? '']
    onChange(next)
    const edge = j === 0 || j === rows.length - 1
    focus(() => (edge ? refs.current[j] : document.getElementById(`${id}-${step < 0 ? 'up' : 'down'}-${j}`)))
  }

  const iconButton =
    'grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30'

  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-describedby={`${id}-limit`}>
      <legend className="mb-2 flex w-full items-center gap-2 text-sm font-bold text-foreground">
        {label}
        {required ? (
          <span aria-hidden className="text-st-needs">
            *
          </span>
        ) : null}
        <span id={`${id}-limit`} className="ml-auto text-[11px] font-medium text-muted tabular-nums">
          {t('limit', { count: items.filter((item) => item.trim()).length, max: LIMITS.items })}
        </span>
      </legend>
      <ol className="flex flex-col gap-2">
        {rows.map((item, i) => {
          const name = t('item', { label, n: i + 1 })
          const phantom = rows.length === 1 && item === ''
          return (
            <li
              key={i}
              className={cn(
                'group/row flex items-start gap-2 rounded-xl border bg-background py-1.5 pr-1.5 pl-3 transition-colors focus-within:border-primary',
                error && 'border-danger/60',
              )}
            >
              <span className="grid h-9 w-6 shrink-0 place-items-center">{MARKERS[kind](i)}</span>
              <div className="flex min-w-0 flex-1 flex-col">
                <textarea
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  aria-label={name}
                  aria-describedby={`${id}-count-${i}`}
                  aria-invalid={Boolean(error) || undefined}
                  rows={1}
                  value={item}
                  maxLength={LIMITS.item}
                  disabled={disabled}
                  placeholder={i === 0 ? placeholder : undefined}
                  onChange={(event) => onChange(rows.map((r, j) => (j === i ? event.target.value : r)))}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      insertAfter(i)
                    } else if (event.key === 'Backspace' && item === '' && rows.length > 1) {
                      event.preventDefault()
                      remove(i)
                    }
                  }}
                  className="min-h-9 w-full resize-none bg-transparent py-1.5 text-[15px] leading-6 [field-sizing:content] placeholder:text-muted/70 focus:outline-none disabled:opacity-60"
                />
                <span
                  className={cn(
                    'self-end transition-opacity',
                    item.length >= LIMITS.item * 0.8
                      ? 'opacity-100'
                      : 'opacity-0 group-focus-within/row:opacity-100',
                  )}
                >
                  <Count id={`${id}-count-${i}`} used={item.length} max={LIMITS.item} />
                </span>
              </div>
              {disabled ? null : (
                <div className="flex shrink-0 items-center">
                  <button
                    id={`${id}-up-${i}`}
                    type="button"
                    disabled={i === 0}
                    aria-label={t('moveUp', { label, n: i + 1 })}
                    onClick={() => move(i, -1)}
                    className={iconButton}
                  >
                    <ArrowUp aria-hidden className="size-4" />
                  </button>
                  <button
                    id={`${id}-down-${i}`}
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
                    onClick={() => remove(i)}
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
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={full}
            aria-label={t('addLabel', { label })}
            onClick={() => insertAfter(rows.length - 1)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed px-3 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-40"
          >
            <Plus aria-hidden className="size-3.5" />
            {t('add')}
          </button>
          <span className="text-[11px] text-muted max-sm:hidden">{t('enterHint')}</span>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
