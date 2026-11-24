'use client'

import type { Schemas } from '@tig/api-client'
import { Check, Copy, MessageSquare } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { LEVEL_META, LEVELS, LevelBadge } from './level-badge'
import { RelationList, SpecChips } from './relation-list'
import { TechnologyDecisionsLink, useTechnologyDecisionCounts } from '@/shared/ui/technology-decisions'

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

const GRID =
  'md:grid md:grid-cols-[3rem_minmax(0,1fr)_7rem_7.5rem_minmax(0,12rem)_4.5rem] md:items-center md:gap-x-3'

/** 채택 수준 분포: 얇은 막대 + 범례(아이콘·글자·개수 — 색만으로 구분하지 않는다) */
function Distribution({ items }: { items: Item[] }) {
  const t = useTranslations('baselines.detail')
  const tl = useTranslations('baselines.levels')
  const counts = LEVELS.map((level) => ({
    level,
    count: items.filter((i) => i.level === level).length,
  })).filter((c) => c.count > 0)
  return (
    <figure aria-label={t('distribution')} className="flex flex-col gap-2.5">
      <div aria-hidden className="flex h-2 gap-[2px] overflow-hidden rounded-full">
        {counts.map(({ level, count }) => (
          <span
            key={level}
            className={cn('h-full first:rounded-l-full last:rounded-r-full', LEVEL_META[level].bar)}
            style={{ flexGrow: count }}
          />
        ))}
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {counts.map(({ level, count }) => {
          const Icon = LEVEL_META[level].icon
          return (
            <span key={level} className="inline-flex items-center gap-1.5">
              <Icon aria-hidden className={cn('size-3.5', LEVEL_META[level].tone)} />
              <span className="text-muted">{tl(level)}</span>
              <span className="font-bold tabular-nums">{count}</span>
            </span>
          )
        })}
      </figcaption>
    </figure>
  )
}

/** 유효 항목 표(FR-019·FR-022): 카테고리별로 묶고, 항목마다 인용 복사·상속/재정의 표시·기한을 보여 준다. */
export function EffectiveItemsTable({ items }: { items: Item[] }) {
  const t = useTranslations('baselines.detail')
  const tl = useTranslations('baselines.levels')
  const [focus, setFocus] = useState<number | null>(null)
  const [ownOnly, setOwnOnly] = useState(false)
  const decisionCounts = useTechnologyDecisionCounts(items.map((i) => i.technology.id))

  useEffect(() => {
    const match = /^#item-(\d+)$/.exec(window.location.hash)
    if (!match) return
    const no = Number(match[1])
    setFocus(no)
    document.getElementById(`item-${no}`)?.scrollIntoView({ block: 'center' })
  }, [])

  if (items.length === 0) return <p className="text-sm text-muted">{t('emptyItems')}</p>
  const ownCount = items.filter((i) => i.origin !== 'inherited').length
  const hasInherited = ownCount < items.length
  const shown = ownOnly ? items.filter((i) => i.origin !== 'inherited') : items
  // 대분류 > 소분류로 묶는다(FR-036). 같은 대분류의 소분류는 붙여 둔다.
  const firstOfParent = new Map<string, number>()
  shown.forEach((item, index) => {
    const key = item.category.parent?.id ?? item.category.id
    if (!firstOfParent.has(key)) firstOfParent.set(key, index)
  })
  const sorted = [...shown].sort(
    (a, b) =>
      (firstOfParent.get(a.category.parent?.id ?? a.category.id) ?? 0) -
      (firstOfParent.get(b.category.parent?.id ?? b.category.id) ?? 0),
  )
  const anchorOf = (technologyId: string) => {
    const target = shown.find((i) => i.technology.id === technologyId && i.origin !== 'inherited')
    return target ? `#item-${target.no}` : null
  }
  const groups = new Map<string, { label: string; parent: string | null; items: Item[] }>()
  for (const item of sorted) {
    const group = groups.get(item.category.id) ?? {
      label: item.category.label,
      parent: item.category.parent?.label ?? null,
      items: [],
    }
    group.items.push(item)
    groups.set(item.category.id, group)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 sm:max-w-md">
          <Distribution items={items} />
        </div>
        {hasInherited ? (
          <div
            role="group"
            aria-label={t('show.label')}
            className="inline-flex rounded-full border bg-surface p-0.5 text-xs"
          >
            {[
              { value: false, label: t('show.all', { count: items.length }) },
              { value: true, label: t('show.own', { count: ownCount }) },
            ].map((option) => (
              <button
                key={String(option.value)}
                type="button"
                aria-pressed={ownOnly === option.value}
                onClick={() => setOwnOnly(option.value)}
                className={cn(
                  'rounded-full px-3 py-1 font-medium text-muted transition-colors hover:text-foreground',
                  ownOnly === option.value && 'bg-background text-foreground shadow-sm',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border bg-background">
        <div aria-hidden className={cn('hidden border-b bg-surface px-4 py-2.5 text-xs text-muted', GRID)}>
          <span>{t('col.no')}</span>
          <span>{t('col.technology')}</span>
          <span>{t('col.version')}</span>
          <span>{t('col.level')}</span>
          <span>{t('col.note')}</span>
          <span />
        </div>
        {[...groups.entries()].map(([id, group]) => (
          <section key={id} aria-label={group.label} className="border-b last:border-b-0">
            <h3 className="flex items-center gap-1.5 bg-surface/60 px-4 py-1.5 text-[11px] font-bold tracking-wide text-muted">
              {group.parent ? (
                <>
                  <span className="font-medium">{group.parent}</span>
                  <span aria-hidden>›</span>
                </>
              ) : null}
              <span className="text-foreground/80">{group.label}</span>
              <span className="font-normal tabular-nums">{group.items.length}</span>
            </h3>
            <ul className="divide-y">
              {group.items.map((item) => {
                const own = item.origin !== 'inherited'
                const anchor = own ? `item-${item.no}` : undefined
                return (
                  <li
                    key={item.citation}
                    id={anchor}
                    className={cn(
                      'flex flex-col gap-1.5 px-4 py-2.5 transition-colors hover:bg-surface/40',
                      own && focus === item.no && 'bg-sky/60 hover:bg-sky/60',
                    )}
                  >
                    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', GRID)}>
                      <span className="w-10 font-mono text-xs text-muted md:w-auto">
                        {own ? `#${item.no}` : '—'}
                      </span>
                      <span
                        className={cn(
                          'min-w-0 truncate text-sm font-semibold',
                          !own && 'font-medium text-muted',
                        )}
                      >
                        {item.technology.name}
                      </span>
                      <span className="text-xs text-muted tabular-nums">{item.versionLabel}</span>
                      <span>
                        <LevelBadge level={item.level} className={cn(!own && 'opacity-70')} />
                      </span>
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        {item.origin !== 'own' ? (
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[11px] font-medium',
                              item.origin === 'inherited'
                                ? 'bg-surface-2 text-muted'
                                : 'bg-primary/10 text-primary',
                            )}
                          >
                            {t(`origin.${item.origin}`)}
                          </span>
                        ) : null}
                        {item.level === 'sunset' && item.sunsetOn ? (
                          <span
                            className={cn(
                              'text-xs font-medium tabular-nums',
                              item.sunsetPassed ? 'text-st-rejected' : 'text-st-needs',
                            )}
                          >
                            {item.sunsetOn} ·{' '}
                            {item.sunsetPassed
                              ? t('sunsetPassed')
                              : t('sunsetIn', { days: daysUntil(item.sunsetOn) })}
                          </span>
                        ) : null}
                        {item.replacementNo && own ? (
                          <a
                            href={`#item-${item.replacementNo}`}
                            className="text-xs text-link hover:underline"
                          >
                            {t('replacement', { no: item.replacementNo })}
                          </a>
                        ) : item.replacementNo ? (
                          <span className="text-xs text-muted">
                            {t('replacement', { no: item.replacementNo })}
                          </span>
                        ) : null}
                      </span>
                      <span className="ml-auto flex items-center justify-end gap-1">
                        {item.commentCount > 0 ? (
                          <span
                            className="inline-flex items-center gap-0.5 text-xs text-muted tabular-nums"
                            title={t('comments', { count: item.commentCount })}
                          >
                            <MessageSquare aria-hidden className="size-3.5" />
                            <span aria-hidden>{item.commentCount}</span>
                            <span className="sr-only">{t('comments', { count: item.commentCount })}</span>
                          </span>
                        ) : null}
                        <CopyButton text={item.citation} label={`${t('copyItem')} ${item.citation}`} />
                      </span>
                    </div>
                    {item.overrides ? (
                      <p className="text-xs text-muted md:pl-[3.75rem]">
                        {t('overrides', {
                          level: tl(item.overrides.level),
                          range: item.overrides.versionLabel,
                        })}{' '}
                        <span className="font-mono">{item.overrides.citation.split(' ')[0]}</span>
                      </p>
                    ) : null}
                    {item.specs.length > 0 ? (
                      <SpecChips specs={item.specs} className="md:pl-[3.75rem]" />
                    ) : null}
                    <RelationList
                      relations={item.technology.relations}
                      hrefOf={anchorOf}
                      className="md:pl-[3.75rem]"
                    />
                    <TechnologyDecisionsLink
                      technology={item.technology}
                      count={decisionCounts[item.technology.id]}
                      className="md:ml-[3.75rem]"
                    />
                    {item.description ? (
                      <Markdown source={item.description} className="text-sm text-muted md:pl-[3.75rem]" />
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
