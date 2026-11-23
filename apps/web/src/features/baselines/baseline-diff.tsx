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
      before.description === after.description &&
      specKey(before) === specKey(after)
    return same ? [] : [{ no, kind: 'changed', before, after }]
  })
}

const specKey = (item: Item) =>
  item.specs
    .map((s) => s.display)
    .sort()
    .join('\n')

/** 스펙 변경(FR-036): 칸 이름으로 맞춰 추가·삭제·값 변경 */
export function specChanges(before: Item, after: Item) {
  const a = new Map(before.specs.map((s) => [s.label, s.display]))
  const b = new Map(after.specs.map((s) => [s.label, s.display]))
  const labels = [...new Set([...a.keys(), ...b.keys()])]
  return labels.flatMap((label) => {
    const from = a.get(label)
    const to = b.get(label)
    if (from === to) return []
    return [{ label, from: from ?? null, to: to ?? null }]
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
          {change.kind === 'changed' && change.before && change.after
            ? (() => {
                const specs = specChanges(change.before, change.after)
                return specs.length > 0 ? (
                  <ul className="flex flex-col gap-1 pl-[3.25rem] text-xs">
                    <li className="text-muted">{t('specs')}</li>
                    {specs.map((s) => (
                      <li key={s.label} className="flex flex-wrap items-center gap-2">
                        {s.from ? (
                          <span className="rounded-md bg-st-rejected/8 px-1.5 py-0.5 text-st-rejected line-through">
                            {s.from}
                          </span>
                        ) : null}
                        {s.from && s.to ? <span aria-hidden>→</span> : null}
                        {s.to ? (
                          <span className="rounded-md bg-st-accepted/10 px-1.5 py-0.5 font-medium text-st-accepted">
                            {s.to}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null
              })()
            : null}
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
