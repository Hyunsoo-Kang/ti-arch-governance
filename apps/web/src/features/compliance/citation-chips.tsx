'use client'

import type { Schemas } from '@tig/api-client'
import { FileText, MessageSquareWarning, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

type CitationView = Schemas['CitationViewDto']

const SEVERITY_TONE: Record<string, string> = {
  high: 'bg-st-rejected',
  medium: 'bg-st-needs',
  low: 'bg-muted',
}
const STATUS_TONE: Record<string, string> = {
  open: 'text-st-rejected',
  resolved: 'text-st-review',
  closed: 'text-st-accepted',
  accepted: 'text-st-needs',
}
const ANSWER_TONE: Record<string, string> = {
  met: 'text-st-accepted',
  unmet: 'text-st-rejected',
  na: 'text-muted',
}

/** 인용 → 그 산출물 버전 주소 */
function hrefOf(c: CitationView): string {
  const base = c.code.startsWith('ADR-') ? '/adrs' : '/reviews'
  return `${base}/${c.code}?v=${c.versionNo}`
}

/**
 * 증빙 인용 칩(T047): `REV-0012@v1 F-2` + 현재 상태(지적사항 종결 등)·대체 표시. 평가 상세·편집기가 import한다.
 * 인터페이스 고정: props를 바꾸지 않는다.
 */
export function CitationChips({
  citations,
  onRemove,
}: {
  citations: Schemas['CitationViewDto'][]
  onRemove?: ((label: string) => void) | undefined
}) {
  const t = useTranslations('compliance.editor.chips')
  const te = useTranslations('compliance.editor.evidence')
  const ta = useTranslations('compliance.editor.answer')
  if (citations.length === 0) return null
  return (
    <ul aria-label={t('list')} className="flex flex-wrap gap-1.5">
      {citations.map((c) => {
        const Icon = c.target === 'finding' ? MessageSquareWarning : FileText
        const status = c.target === 'finding' ? c.currentStatus : null
        const answer = c.target === 'checklist' ? c.answer : null
        return (
          <li
            key={c.label}
            className={cn(
              'm-roll-in group inline-flex max-w-full items-center gap-1.5 rounded-full border bg-surface py-0.5 pl-2.5 text-[11px]',
              onRemove ? 'pr-0.5' : 'pr-2.5',
              c.retired && 'border-dashed',
            )}
          >
            {c.severity ? (
              <span
                aria-hidden
                className={cn('size-1.5 shrink-0 rounded-full', SEVERITY_TONE[c.severity] ?? 'bg-muted')}
              />
            ) : (
              <Icon aria-hidden className="size-3 shrink-0 text-muted" />
            )}
            <Link
              href={hrefOf(c)}
              title={c.title ?? undefined}
              className={cn(
                'truncate font-mono font-bold text-foreground underline-offset-2 hover:text-primary hover:underline',
                c.retired && 'text-muted line-through',
              )}
            >
              {c.label}
            </Link>
            {c.severity ? <span className="sr-only">{te(`severity.${c.severity}`)}</span> : null}
            {status ? (
              <span className={cn('font-bold', STATUS_TONE[status] ?? 'text-muted')}>
                {te.has(`status.${status}`) ? te(`status.${status}`) : status}
              </span>
            ) : null}
            {answer ? (
              <span className={cn('font-bold', ANSWER_TONE[answer] ?? 'text-muted')}>
                {ta.has(answer) ? ta(answer) : answer}
              </span>
            ) : null}
            {c.retired ? <span className="font-bold text-st-needs">{t('retired')}</span> : null}
            {onRemove ? (
              <button
                type="button"
                aria-label={t('remove', { label: c.label })}
                onClick={() => onRemove(c.label)}
                className="grid size-5 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <X aria-hidden className="size-3" />
              </button>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
