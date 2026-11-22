import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { WordDiff } from '@/shared/review/version-diff'
import { cn } from '@/shared/lib/cn'
import { LevelBadge } from './level-badge'

type Item = Schemas['ItemDto']

interface Change {
  no: number
  kind: 'added' | 'removed' | 'changed'
  before?: Item
  after?: Item
}

/** 항목 번호로 맞춰 추가·삭제·변경을 고른다(FR-021). 상속 항목은 비교하지 않는다. */
export function itemChanges(left: Item[], right: Item[]): Change[] {
  const own = (items: Item[]) => new Map(items.filter((i) => i.origin !== 'inherited').map((i) => [i.no, i]))
  const a = own(left)
  const b = own(right)
  const nos = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x - y)
  return nos.flatMap((no): Change[] => {
    const before = a.get(no)
    const after = b.get(no)
    if (!before && after) return [{ no, kind: 'added', after }]
    if (before && !after) return [{ no, kind: 'removed', before }]
    if (!before || !after) return []
    const same =
      before.technology.id === after.technology.id &&
      before.category.id === after.category.id &&
      before.level === after.level &&
      before.versionLabel === after.versionLabel &&
      (before.sunsetOn ?? '') === (after.sunsetOn ?? '') &&
      before.description === after.description
    return same ? [] : [{ no, kind: 'changed', before, after }]
  })
}

function Summary({ item }: { item: Item }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold">{item.technology.name}</span>
      <span className="text-xs text-muted">{item.versionLabel}</span>
      <LevelBadge level={item.level} />
      {item.sunsetOn ? <span className="text-xs text-muted">{item.sunsetOn}</span> : null}
    </span>
  )
}

export function BaselineItemDiff({ left, right }: { left: Item[]; right: Item[] }) {
  const t = useTranslations('baselines.compare')
  const changes = itemChanges(left, right)
  if (changes.length === 0) return <p className="text-sm text-muted">{t('noItemChanges')}</p>
  const tone = { added: 'text-st-accepted', removed: 'text-st-rejected', changed: 'text-st-review' }
  return (
    <ul className="flex flex-col divide-y rounded-xl border bg-background">
      {changes.map((change) => (
        <li key={change.no} className="flex flex-col gap-2 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-10 font-mono text-xs text-muted">#{change.no}</span>
            <span className={cn('text-xs font-bold', tone[change.kind])}>{t(change.kind)}</span>
            {change.kind === 'removed' && change.before ? (
              <span className="line-through opacity-70">
                <Summary item={change.before} />
              </span>
            ) : null}
            {change.kind === 'added' && change.after ? <Summary item={change.after} /> : null}
            {change.kind === 'changed' && change.before && change.after ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                <span className="opacity-60">
                  <Summary item={change.before} />
                </span>
                <span aria-hidden className="text-muted">
                  →
                </span>
                <Summary item={change.after} />
              </span>
            ) : null}
          </div>
          {change.kind === 'changed' &&
          change.before &&
          change.after &&
          change.before.description !== change.after.description ? (
            <div className="pl-[3.25rem]">
              <p className="text-xs text-muted">{t('description')}</p>
              <WordDiff before={change.before.description} after={change.after.description} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
