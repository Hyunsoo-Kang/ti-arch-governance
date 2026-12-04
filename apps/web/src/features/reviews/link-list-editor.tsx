'use client'

import { isEvidenceUrl, LINK_NAME_MAX, LINK_URL_MAX } from '@tig/rules'
import { Link2, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export interface LinkItem {
  name: string
  url: string
}

const URL_HINT = 'https://'
const isUrl = (url: string) => isEvidenceUrl(url.trim())

/** 이름·주소 링크 목록(첨부·증빙). http·https만 받는다(rev@1.links) */
export function LinkListEditor({
  value,
  onChange,
  disabled,
  max,
  addLabel,
  compact,
}: {
  value: LinkItem[]
  onChange: (next: LinkItem[]) => void
  disabled: boolean
  max: number
  addLabel: string
  compact?: boolean
}) {
  const t = useTranslations('reviews.editor')
  const update = (index: number, patch: Partial<LinkItem>) =>
    onChange(value.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const input =
    'h-9 min-w-0 rounded-lg border bg-background px-3 text-[13px] outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60'
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {value.map((link, index) => {
            const bad = link.url.trim().length > 0 && !isUrl(link.url)
            return (
              <li key={index} className="flex items-center gap-2">
                <Link2 aria-hidden className="size-4 shrink-0 text-muted" />
                <input
                  aria-label={`${t('linkName')} ${index + 1}`}
                  placeholder={t('linkName')}
                  className={cn(input, compact ? 'w-32' : 'w-44')}
                  value={link.name}
                  maxLength={LINK_NAME_MAX}
                  disabled={disabled}
                  onChange={(event) => update(index, { name: event.target.value })}
                />
                <input
                  aria-label={`${t('linkUrl')} ${index + 1}`}
                  aria-invalid={bad || undefined}
                  placeholder={URL_HINT}
                  type="url"
                  className={cn(input, 'flex-1 font-mono', bad && 'border-danger')}
                  value={link.url}
                  maxLength={LINK_URL_MAX}
                  disabled={disabled}
                  onChange={(event) => update(index, { url: event.target.value })}
                />
                {disabled ? null : (
                  <button
                    type="button"
                    aria-label={t('removeLink', { n: index + 1 })}
                    onClick={() => onChange(value.filter((_, i) => i !== index))}
                    className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
      {!disabled && value.length < max ? (
        <button
          type="button"
          onClick={() => onChange([...value, { name: '', url: '' }])}
          className="inline-flex w-fit items-center gap-1 rounded-full border border-dashed px-3 py-1 text-xs font-bold text-muted transition-colors hover:border-primary hover:text-brand"
        >
          <Plus aria-hidden className="size-3.5" />
          {addLabel}
        </button>
      ) : null}
    </div>
  )
}

/** 저장 본문용: 주소가 올바른 링크만, 이름이 비면 주소로 */
export function cleanLinks(links: LinkItem[]): LinkItem[] {
  return links
    .filter((l) => isUrl(l.url))
    .map((l) => ({ name: l.name.trim() || l.url.trim().slice(0, 80), url: l.url.trim() }))
}
