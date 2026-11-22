'use client'

import { Bold, Code, Heading2, Link2, List, ListOrdered, Table } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'

const MODES = ['write', 'preview'] as const

type Action = 'heading' | 'bold' | 'list' | 'ordered' | 'link' | 'table' | 'code'

const ICONS = {
  heading: Heading2,
  bold: Bold,
  list: List,
  ordered: ListOrdered,
  link: Link2,
  table: Table,
  code: Code,
}

interface Samples {
  bold: string
  link: string
  table: string
}

function apply(
  action: Action,
  text: string,
  start: number,
  end: number,
  samples: Samples,
): { text: string; cursor: number } {
  const selected = text.slice(start, end)
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const wrap = (left: string, right: string, fallback: string) => {
    const inner = selected || fallback
    const next = text.slice(0, start) + left + inner + right + text.slice(end)
    return { text: next, cursor: start + left.length + inner.length + right.length }
  }
  const prefix = (marker: string) => {
    const next = text.slice(0, lineStart) + marker + text.slice(lineStart)
    return { text: next, cursor: end + marker.length }
  }
  switch (action) {
    case 'heading':
      return prefix('## ')
    case 'list':
      return prefix('- ')
    case 'ordered':
      return prefix('1. ')
    case 'bold':
      return wrap('**', '**', samples.bold)
    case 'code':
      return wrap('`', '`', 'code')
    case 'link':
      return wrap('[', '](https://)', samples.link)
    case 'table': {
      const table = `\n${samples.table}\n| --- | --- |\n|  |  |\n`
      return { text: text.slice(0, end) + table + text.slice(end), cursor: end + table.length }
    }
  }
}

export function MarkdownField({
  label,
  hint,
  value,
  onChange,
  maxLength,
  error,
  disabled,
  rows = 6,
}: {
  label: string
  hint?: string
  value: string
  onChange: (value: string) => void
  maxLength: number
  error?: string | undefined
  disabled?: boolean
  rows?: number
}) {
  const t = useTranslations('principles.editor')
  const id = useId()
  const ref = useRef<HTMLTextAreaElement>(null)
  const [tab, setTab] = useState<'write' | 'preview'>('write')

  const run = (action: Action) => {
    const el = ref.current
    if (!el) return
    const next = apply(action, value, el.selectionStart, el.selectionEnd, {
      bold: t('sample.bold'),
      link: t('sample.link'),
      table: t('sample.table'),
    })
    if (next.text.length > maxLength) return
    onChange(next.text)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(next.cursor, next.cursor)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <label htmlFor={id} className="text-sm font-black text-brand">
            {label}
          </label>
          {hint ? <p className="text-xs text-muted">{hint}</p> : null}
        </div>
        <div
          role="tablist"
          aria-label={t('mode', { label })}
          className="flex rounded-full bg-surface-2 p-0.5 text-xs font-bold"
        >
          {MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={tab === mode}
              onClick={() => setTab(mode)}
              className={cn(
                'rounded-full px-3 py-1 transition-colors',
                tab === mode ? 'bg-background text-foreground shadow-sm' : 'text-muted hover:text-foreground',
              )}
            >
              {t(mode)}
            </button>
          ))}
        </div>
      </div>
      <div
        className={cn(
          'overflow-hidden rounded-2xl border bg-background transition-colors focus-within:border-primary',
          error && 'border-danger',
        )}
      >
        {tab === 'write' ? (
          <>
            <div
              role="toolbar"
              aria-label={t('toolbar', { label })}
              className="flex gap-0.5 border-b bg-surface px-2 py-1"
            >
              {(Object.keys(ICONS) as Action[]).map((action) => {
                const Icon = ICONS[action]
                return (
                  <button
                    key={action}
                    type="button"
                    disabled={disabled}
                    onClick={() => run(action)}
                    aria-label={t(`tool.${action}`)}
                    title={t(`tool.${action}`)}
                    className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-40"
                  >
                    <Icon aria-hidden className="size-4" />
                  </button>
                )
              })}
            </div>
            <textarea
              ref={ref}
              id={id}
              value={value}
              rows={rows}
              maxLength={maxLength}
              disabled={disabled}
              aria-invalid={Boolean(error)}
              aria-describedby={`${id}-count`}
              onChange={(event) => onChange(event.target.value)}
              className="block w-full resize-y bg-transparent px-4 py-3 font-mono text-sm leading-7 outline-none disabled:opacity-60"
            />
          </>
        ) : (
          <div className="min-h-32 px-4 py-3">
            {value.trim() ? (
              <Markdown source={value} className="text-sm" />
            ) : (
              <p className="text-sm text-muted">{t('emptyPreview')}</p>
            )}
          </div>
        )}
      </div>
      <div className="flex justify-between text-xs">
        <span className="text-danger" role={error ? 'alert' : undefined}>
          {error}
        </span>
        <span id={`${id}-count`} className="text-muted tabular-nums">
          {t('count', { count: value.length, max: maxLength })}
        </span>
      </div>
    </div>
  )
}
