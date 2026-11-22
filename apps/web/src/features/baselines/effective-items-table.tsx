'use client'

import type { Schemas } from '@tig/api-client'
import { Check, Copy, MessageSquare } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { LevelBadge } from './level-badge'

type Item = Schemas['ItemDto']

function daysUntil(date: string): number {
  const today = new Date(new Date().getTime() + 9 * 3_600_000).toISOString().slice(0, 10)
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000)
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useTranslations('baselines.detail')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 1500)
    return () => window.clearTimeout(id)
  }, [copied])
  return (
    <button
      type="button"
      aria-label={label}
      title={copied ? t('copied') : label}
      onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
      className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-foreground"
    >
      {copied ? (
        <Check aria-hidden className="size-3.5 text-st-accepted" />
      ) : (
        <Copy aria-hidden className="size-3.5" />
      )}
    </button>
  )
}

/** 유효 항목 표(FR-019·FR-022): 카테고리별로 묶고, 항목마다 인용 복사·상속/재정의 표시·기한을 보여 준다. */
export function EffectiveItemsTable({ items }: { items: Item[] }) {
  const t = useTranslations('baselines.detail')
  const tl = useTranslations('baselines.levels')
  const [focus, setFocus] = useState<number | null>(null)

  useEffect(() => {
    const match = /^#item-(\d+)$/.exec(window.location.hash)
    if (!match) return
    const no = Number(match[1])
    setFocus(no)
    document.getElementById(`item-${no}`)?.scrollIntoView({ block: 'center' })
  }, [])

  if (items.length === 0) return <p className="text-sm text-muted">{t('emptyItems')}</p>
  const groups = new Map<string, { label: string; items: Item[] }>()
  for (const item of items) {
    const group = groups.get(item.category.id) ?? { label: item.category.label, items: [] }
    group.items.push(item)
    groups.set(item.category.id, group)
  }

  return (
    <div className="flex flex-col gap-5">
      {[...groups.entries()].map(([id, group]) => (
        <section key={id} aria-label={group.label}>
          <h3 className="mb-2 text-xs font-medium text-muted">{group.label}</h3>
          <ul className="divide-y overflow-hidden rounded-xl border bg-background">
            {group.items.map((item) => {
              const own = item.origin !== 'inherited'
              const anchor = own ? `item-${item.no}` : undefined
              return (
                <li
                  key={item.citation}
                  id={anchor}
                  className={cn(
                    'flex flex-col gap-1.5 px-4 py-3 transition-colors',
                    own && focus === item.no && 'bg-sky/60',
                    !own && 'bg-surface/50',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="w-10 font-mono text-xs text-muted">{own ? `#${item.no}` : ''}</span>
                    <span className="text-sm font-semibold">{item.technology.name}</span>
                    <span className="text-xs text-muted">{item.versionLabel}</span>
                    <LevelBadge level={item.level} />
                    {item.level === 'sunset' && item.sunsetOn ? (
                      <span
                        className={cn(
                          'text-xs font-medium',
                          item.sunsetPassed ? 'text-st-rejected' : 'text-st-needs',
                        )}
                      >
                        {item.sunsetOn} ·{' '}
                        {item.sunsetPassed
                          ? t('sunsetPassed')
                          : t('sunsetIn', { days: daysUntil(item.sunsetOn) })}
                      </span>
                    ) : null}
                    {item.origin !== 'own' ? (
                      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted">
                        {t(`origin.${item.origin}`)}
                      </span>
                    ) : null}
                    {item.replacementNo && own ? (
                      <a href={`#item-${item.replacementNo}`} className="text-xs text-link hover:underline">
                        {t('replacement', { no: item.replacementNo })}
                      </a>
                    ) : item.replacementNo ? (
                      <span className="text-xs text-muted">
                        {t('replacement', { no: item.replacementNo })}
                      </span>
                    ) : null}
                    <span className="ml-auto flex items-center gap-1">
                      {item.commentCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs text-muted">
                          <MessageSquare aria-hidden className="size-3.5" />
                          {t('comments', { count: item.commentCount })}
                        </span>
                      ) : null}
                      <CopyButton text={item.citation} label={`${t('copyItem')} ${item.citation}`} />
                    </span>
                  </div>
                  {item.overrides ? (
                    <p className="pl-[3.25rem] text-xs text-muted">
                      {t('overrides', {
                        level: tl(item.overrides.level),
                        range: item.overrides.versionLabel,
                      })}{' '}
                      <span className="font-mono">{item.overrides.citation.split(' ')[0]}</span>
                    </p>
                  ) : null}
                  {item.description ? (
                    <Markdown source={item.description} className="pl-[3.25rem] text-sm" />
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
