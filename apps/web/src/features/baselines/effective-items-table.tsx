'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowRight, Check, Copy, CornerDownRight, GitBranch, MessageSquare, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { stagger } from '@/shared/ui/record'
import { useTechnologyDecisionCounts } from '@/shared/ui/technology-decisions'
import { LEVEL_META, LEVELS, type Level, LevelBadge } from './level-badge'
import { SpecChips, visibleRelations } from './relation-list'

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
      className="grid size-7 place-items-center rounded-md text-muted transition-colors hover:bg-background hover:text-foreground"
    >
      {copied ? (
        <Check aria-hidden className="size-3.5 text-st-accepted" />
      ) : (
        <Copy aria-hidden className="size-3.5" />
      )}
    </button>
  )
}

/**
 * 한 줄 격자. 좁은 화면: [번호 | 기술 | 동작] 다음 줄에 버전·수준, 그다음 비고.
 * 넓은 화면: 번호 · 기술 · 버전 범위 · 채택 수준 · 비고 · 동작 여섯 칸.
 */
const ROW =
  'grid grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 md:grid-cols-[2.75rem_minmax(0,1.5fr)_6.5rem_7.5rem_minmax(0,1fr)_4rem] md:gap-x-4'

/**
 * 채택 수준 범례 겸 거르개: 다섯 수준을 한 띠에 늘어놓고, 칸마다 아이콘·이름·개수·비율 막대.
 * 항목이 하나여도 빈 수준이 옅게 남아 "무엇이 없는지"까지 읽힌다. 누르면 그 수준만 본다.
 */
function AdoptionMix({
  items,
  active,
  onPick,
}: {
  items: Item[]
  active: Level | null
  onPick: (level: Level | null) => void
}) {
  const t = useTranslations('baselines.detail')
  const tl = useTranslations('baselines.levels')
  const total = items.length
  const counts = LEVELS.map((level) => ({ level, count: items.filter((i) => i.level === level).length }))
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={t('distribution')}
        className="grid grid-cols-5 overflow-hidden rounded-xl bg-surface"
      >
        {counts.map(({ level, count }) => {
          const { icon: Icon, tone, tile } = LEVEL_META[level]
          const on = active === level
          const empty = count === 0
          return (
            <button
              key={level}
              type="button"
              disabled={empty}
              aria-pressed={on}
              onClick={() => onPick(on ? null : level)}
              className={cn(
                'group flex min-w-0 flex-col items-start gap-0.5 px-2 py-2 text-left transition-colors sm:px-3',
                'not-first:shadow-[-1px_0_0_0_var(--border)]',
                empty ? 'cursor-default' : 'hover:bg-surface-2',
                on && tile,
              )}
            >
              <span className="flex items-center gap-1.5">
                <Icon aria-hidden className={cn('size-3.5 shrink-0', empty ? 'text-muted' : tone)} />
                <span
                  className={cn(
                    'font-mono text-base leading-none font-black tabular-nums',
                    empty ? 'text-muted' : 'text-foreground',
                  )}
                >
                  {count}
                </span>
              </span>
              <span
                className={cn(
                  'w-full truncate text-[11px] font-bold',
                  empty ? 'text-muted' : on ? tone : 'text-foreground/80',
                )}
              >
                {tl(level)}
              </span>
              <span aria-hidden className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface-2">
                {count > 0 ? (
                  <span
                    className={cn('m-grow-x block h-full rounded-full', LEVEL_META[level].bar)}
                    style={{ width: `${(count / total) * 100}%` }}
                  />
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
      {active ? (
        <p role="status" className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {t('filtered', { level: tl(active) })}
          <button
            type="button"
            onClick={() => onPick(null)}
            className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 font-bold text-foreground hover:bg-surface-2"
          >
            <X aria-hidden className="size-3" />
            {t('clearFilter')}
          </button>
        </p>
      ) : null}
    </div>
  )
}

/** 기술 관계 칩: "후속 기술 → Rocky Linux". 같은 기준선의 항목이면 그 줄로 이동한다 */
function RelationChips({
  relations,
  hrefOf,
}: {
  relations: Item['technology']['relations']
  hrefOf: (technologyId: string) => string | null
}) {
  const t = useTranslations('baselines.relations')
  const list = visibleRelations(relations)
  if (list.length === 0) return null
  return (
    <ul aria-label={t('title')} className="flex flex-wrap gap-1.5">
      {list.map((r) => {
        const href = hrefOf(r.technology.id)
        return (
          <li
            key={r.id}
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-background py-0.5 pr-2.5 pl-2 text-xs shadow-[0_0_0_1px_var(--border)]"
          >
            <span className="text-muted">{t(r.label as 'runs_on')}</span>
            <ArrowRight aria-hidden className="size-3 shrink-0 text-muted" />
            {href ? (
              <a href={href} className="truncate font-bold text-link hover:underline">
                {r.technology.name}
              </a>
            ) : (
              <span className="truncate font-bold">{r.technology.name}</span>
            )}
            {r.versionNote ? <span className="text-muted">({r.versionNote})</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * 기준 항목 매트릭스(FR-019·FR-022): 채택 수준 범례(누르면 거름) + 카테고리별 묶음 표.
 * 항목마다 수준 알약·버전 범위·관계 칩·결정 수·인용 복사. 자기 항목은 `#item-n` 앵커를 둔다.
 */
export function EffectiveItemsTable({ items }: { items: Item[] }) {
  const t = useTranslations('baselines.detail')
  const tl = useTranslations('baselines.levels')
  const ta = useTranslations('adrs.detail')
  const [focus, setFocus] = useState<number | null>(null)
  const [ownOnly, setOwnOnly] = useState(false)
  const [level, setLevel] = useState<Level | null>(null)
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
  const scoped = ownOnly ? items.filter((i) => i.origin !== 'inherited') : items
  const pickedLevel = level && scoped.some((i) => i.level === level) ? level : null
  const shown = pickedLevel ? scoped.filter((i) => i.level === pickedLevel) : scoped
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
    const target = items.find((i) => i.technology.id === technologyId && i.origin !== 'inherited')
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
  let row = 0

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="min-w-0 flex-1">
          <AdoptionMix items={scoped} active={pickedLevel} onPick={setLevel} />
        </div>
        {hasInherited ? (
          <div
            role="group"
            aria-label={t('show.label')}
            className="inline-flex self-start rounded-full bg-surface p-0.5 text-xs lg:self-end"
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

      <div className="overflow-hidden rounded-2xl bg-surface">
        <div
          aria-hidden
          className={cn(ROW, 'hidden px-4 pt-3 pb-2 text-[11px] font-bold tracking-wide text-muted md:grid')}
        >
          <span>{t('col.no')}</span>
          <span>{t('col.technology')}</span>
          <span>{t('col.version')}</span>
          <span>{t('col.level')}</span>
          <span>{t('col.note')}</span>
          <span />
        </div>
        {[...groups.entries()].map(([id, group]) => (
          <section key={id} aria-label={group.label}>
            <h3 className="flex items-center gap-1.5 bg-surface-2/60 px-4 py-1.5 text-[11px] font-bold tracking-wide text-muted">
              {group.parent ? (
                <>
                  <span className="font-medium">{group.parent}</span>
                  <span aria-hidden>›</span>
                </>
              ) : null}
              <span className="text-foreground/85">{group.label}</span>
              <span className="ml-1 flex items-center gap-0.5" aria-hidden>
                {group.items.map((item) => (
                  <span
                    key={item.citation}
                    className={cn('size-1.5 rounded-full', LEVEL_META[item.level].bar)}
                  />
                ))}
              </span>
              <span className="ml-auto font-mono font-bold tabular-nums">{group.items.length}</span>
            </h3>
            <ul className="divide-y divide-border/70">
              {group.items.map((item) => {
                const own = item.origin !== 'inherited'
                const anchor = own ? `item-${item.no}` : undefined
                const meta = LEVEL_META[item.level]
                const decisions = decisionCounts[item.technology.id]
                const hasNote =
                  item.origin !== 'own' ||
                  (item.level === 'sunset' && item.sunsetOn) ||
                  item.replacementNo ||
                  item.overrides ||
                  decisions
                return (
                  <li
                    key={item.citation}
                    id={anchor}
                    className={cn(
                      ROW,
                      'm-fade-up scroll-mt-24 px-4 py-3 transition-colors hover:bg-surface-2/50 md:items-start',
                      (item.level === 'prohibited' || item.level === 'sunset') && own && meta.tile,
                      own && focus === item.no && 'bg-sky hover:bg-sky',
                    )}
                    style={stagger(Math.min(row++, 10) + 3)}
                  >
                    <span
                      className={cn(
                        'pt-0.5 font-mono text-xs font-bold tabular-nums',
                        own ? 'text-muted' : 'text-muted/70',
                      )}
                    >
                      {own ? `#${item.no}` : '—'}
                    </span>
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <span
                        className={cn(
                          'min-w-0 text-sm leading-snug font-bold break-keep',
                          !own && 'font-medium text-muted',
                        )}
                      >
                        {item.technology.name}
                      </span>
                      {item.specs.length > 0 ? <SpecChips specs={item.specs} /> : null}
                      <RelationChips relations={item.technology.relations} hrefOf={anchorOf} />
                    </div>
                    <div className="col-start-3 row-start-1 flex items-center justify-end gap-0.5 md:col-start-6">
                      {item.commentCount > 0 ? (
                        <span
                          className="inline-flex items-center gap-0.5 px-1 text-xs text-muted tabular-nums"
                          title={t('comments', { count: item.commentCount })}
                        >
                          <MessageSquare aria-hidden className="size-3.5" />
                          <span aria-hidden>{item.commentCount}</span>
                          <span className="sr-only">{t('comments', { count: item.commentCount })}</span>
                        </span>
                      ) : null}
                      <CopyButton text={item.citation} label={`${t('copyItem')} ${item.citation}`} />
                    </div>
                    <div className="col-span-2 col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 md:contents">
                      <span className="text-xs font-medium text-muted tabular-nums md:pt-1">
                        {item.versionLabel}
                      </span>
                      <span className="flex flex-col items-start gap-1">
                        <LevelBadge
                          level={item.level}
                          className={cn('border-transparent font-bold', meta.tile, !own && 'opacity-75')}
                        />
                        {item.level === 'sunset' && item.sunsetOn ? (
                          <span
                            className={cn(
                              'text-[11px] font-bold tabular-nums',
                              item.sunsetPassed ? 'text-st-rejected' : 'text-st-needs',
                            )}
                          >
                            {item.sunsetOn} ·{' '}
                            {item.sunsetPassed
                              ? t('sunsetPassed')
                              : t('sunsetIn', { days: daysUntil(item.sunsetOn) })}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div
                      className={cn(
                        'col-span-2 col-start-2 flex min-w-0 flex-col gap-1 text-xs md:col-span-1 md:col-start-5',
                        !hasNote && 'hidden md:flex',
                      )}
                    >
                      {item.origin !== 'own' ? (
                        <span
                          className={cn(
                            'w-fit rounded-full px-2 py-0.5 text-[11px] font-bold',
                            item.origin === 'inherited'
                              ? 'bg-surface-2 text-muted'
                              : 'bg-primary/12 text-primary',
                          )}
                        >
                          {t(`origin.${item.origin}`)}
                        </span>
                      ) : null}
                      {item.overrides ? (
                        <span className="flex items-start gap-1 text-muted">
                          <CornerDownRight aria-hidden className="mt-px size-3 shrink-0" />
                          <span>
                            {t('overrides', {
                              level: tl(item.overrides.level),
                              range: item.overrides.versionLabel,
                            })}{' '}
                            <span className="font-mono">{item.overrides.citation.split(' ')[0]}</span>
                          </span>
                        </span>
                      ) : null}
                      {item.replacementNo ? (
                        own ? (
                          <a href={`#item-${item.replacementNo}`} className="w-fit text-link hover:underline">
                            {t('replacement', { no: item.replacementNo })}
                          </a>
                        ) : (
                          <span className="text-muted">{t('replacement', { no: item.replacementNo })}</span>
                        )
                      ) : null}
                      {decisions ? (
                        <Link
                          href={`/adrs?technologyId=${item.technology.id}&technologyName=${encodeURIComponent(item.technology.name)}&includeRetired=true`}
                          aria-label={ta('technologyDecisions', { count: decisions })}
                          title={ta('technologyDecisions', { count: decisions })}
                          className="inline-flex w-fit items-center gap-1 font-bold text-link underline-offset-4 hover:underline"
                        >
                          <GitBranch aria-hidden className="size-3.5" />
                          {t('decisions', { count: decisions })}
                        </Link>
                      ) : null}
                      {!hasNote ? (
                        <span aria-hidden className="hidden text-muted md:inline">
                          —
                        </span>
                      ) : null}
                    </div>
                    {item.description ? (
                      <Markdown
                        source={item.description}
                        className="col-span-2 col-start-2 max-w-[72ch] text-sm text-muted md:col-span-4"
                      />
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
