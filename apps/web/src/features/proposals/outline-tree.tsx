'use client'

import { outlineNumbers } from '@tig/rules'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { chapterAnchor } from './chapter-map'
import { OutlinePages } from './outline-pages'
import {
  hasContent,
  type OutlineContent,
  type OutlinePrinciple,
  type OutlineRow,
  shortLabel,
} from './outline-model'

const CHIPS = 5

const INDENT = ['', 'pl-0', 'pl-5 sm:pl-9', 'pl-10 sm:pl-[4.75rem]'] as const
const TITLE = [
  '',
  'text-[17px] font-black text-brand',
  'text-[15px] font-bold text-foreground',
  'text-sm font-medium text-foreground',
] as const

function Chips({ codes, byCode }: { codes: string[]; byCode: Map<string, OutlinePrinciple> }) {
  const t = useTranslations('proposals')
  if (codes.length === 0) return null
  return (
    <span className="flex flex-wrap gap-1">
      {codes.slice(0, CHIPS).map((code) => {
        const p = byCode.get(code)
        return (
          <span
            key={code}
            title={p?.name ?? t('hiddenPrinciple')}
            className="rounded-md bg-primary/8 px-1.5 py-0.5 font-mono text-[11px] text-foreground"
          >
            {p ? shortLabel(p) : code}
          </span>
        )
      })}
      {codes.length > CHIPS ? (
        <span className="px-1 py-0.5 text-[11px] text-muted">{t('more', { n: codes.length - CHIPS })}</span>
      ) : null}
    </span>
  )
}

/** 책 차례처럼 읽는 목차. onSelect를 주면 줄을 눌러 그 자리에서 고친다 */
export function OutlineTree({
  rows,
  byCode,
  contents,
  showPages = false,
  selectedId = null,
  onSelect,
  renderEditor,
}: {
  rows: OutlineRow[]
  byCode: Map<string, OutlinePrinciple>
  contents?: ReadonlyMap<string, OutlineContent>
  /** 장표를 목차 아래에 펼친다 */
  showPages?: boolean
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  renderEditor?: (row: OutlineRow, index: number, number: string) => ReactNode
}) {
  const t = useTranslations('proposals')
  const numbers = outlineNumbers(rows)
  return (
    <ol className="flex flex-col">
      {rows.map((row, i) => {
        const number = numbers[i] ?? ''
        const on = row.id === selectedId
        const content = contents?.get(row.id)
        const writing = content?.status === 'running'
        const body = (
          <>
            <span
              className={cn(
                'w-9 shrink-0 font-mono whitespace-nowrap tabular-nums sm:w-10',
                row.level === 1 ? 'text-[17px] font-black text-primary' : 'text-xs leading-6 text-muted',
              )}
            >
              {number}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-baseline gap-2">
                <span className={cn('min-w-0 break-keep', TITLE[row.level])}>
                  {row.title || <span className="text-muted">{t('untitled')}</span>}
                </span>
                {row.fromRfp ? (
                  <span className="shrink-0 rounded-md bg-surface-2 px-1.5 text-[10px] leading-4 font-bold text-muted">
                    {t('rfpMark')}
                  </span>
                ) : null}
                <span aria-hidden className="min-w-4 flex-1 border-b border-dotted border-muted/40" />
                {row.principles.length > 0 ? (
                  <span className="shrink-0 text-xs text-muted tabular-nums">
                    {t('principleCount', { n: row.principles.length })}
                  </span>
                ) : null}
              </span>
              {writing ? (
                <span className="flex items-center gap-1.5 text-[13px] text-link">
                  <Loader2 aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
                  {t('content.running')}
                </span>
              ) : hasContent(content) && !showPages ? (
                <span className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                  <span className="font-bold text-foreground">{content.catchphrase}</span>
                  <span className="text-xs text-muted tabular-nums">
                    {t('pageCount', { n: content.pages.length })}
                  </span>
                </span>
              ) : null}
              {row.gist ? <span className="text-[13px] leading-relaxed text-muted">{row.gist}</span> : null}
              <Chips codes={row.principles} byCode={byCode} />
            </span>
          </>
        )
        const line = cn(
          'flex w-full items-baseline gap-2 rounded-xl py-2 pr-3 text-left',
          INDENT[row.level],
          row.level === 1 && i > 0 && 'mt-5',
        )
        return (
          <li key={row.id} id={row.level === 1 ? chapterAnchor(row.id) : undefined} className="scroll-mt-20">
            {on && renderEditor ? (
              <div className={cn('m-row-expand py-1.5', INDENT[row.level])}>
                {renderEditor(row, i, number)}
              </div>
            ) : onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(row.id)}
                className={cn(
                  line,
                  'transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                )}
              >
                {body}
                <span className="sr-only">{t('edit')}</span>
              </button>
            ) : (
              <div className={line}>{body}</div>
            )}
            {showPages && !on && hasContent(content) ? (
              <div className={cn('pt-1 pb-4', INDENT[row.level])}>
                <OutlinePages title={`${number} ${row.title}`} content={content} />
              </div>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
