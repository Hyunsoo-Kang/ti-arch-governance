'use client'

import type { Schemas } from '@tig/api-client'
import { ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { LEVEL_META } from '@/shared/ui/level-badge'
import { type RadarItem, techUsage } from './radar-chart'

type Usage = Schemas['UsageTechnologyDto']

/** 먼저 볼 것으로 보여 주는 점 수 */
const SHOWN = 6

/**
 * 049 레이더 옆 칸: 먼저 볼 것(경고 점 — 누르면 패널) · 숫자 세 개 · 기준선 밖에 깔린 기술.
 * 레이더가 가운데 원이라 생기는 좌우 빈자리를 읽을거리로 채운다
 */
export function RadarSide({
  items,
  usage,
  offBaseline,
  selected,
  onSelect,
}: {
  items: RadarItem[]
  usage: ReadonlyMap<string, Usage>
  offBaseline: Usage[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  const t = useTranslations('baselines.radar.side')
  const tc = useTranslations('baselines.radar.chart')
  const placed = items.map((item) => ({ item, used: techUsage(usage.get(item.technologyId)) }))
  // 먼저 볼 것: 위험한 설치가 있는 기술 — 그 설치의 시스템 수와 버전
  const watch = placed
    .filter((p) => p.used?.flagged)
    .map((p) => {
      const risky = (usage.get(p.item.technologyId)?.installs ?? []).filter((i) => i.flagged)
      return {
        ...p,
        riskySystems: new Set(risky.map((i) => i.system.id)).size,
        riskyVersions: [...new Set(risky.map((i) => i.version))],
      }
    })
    .sort((a, b) => b.riskySystems - a.riskySystems)
  const installed = placed.filter((p) => p.used).length
  const flaggedInstalls = [...usage.values()].reduce(
    (n, u) => n + u.installs.filter((i) => i.flagged).length,
    0,
  )

  return (
    <aside className="flex min-w-0 flex-col gap-5 @4xl:border-l @4xl:pl-6">
      <dl className="grid grid-cols-3 gap-3">
        <Stat label={t('installed')} n={installed} />
        <Stat label={t('flagged')} n={flaggedInstalls} tone={flaggedInstalls > 0 ? 'danger' : null} />
        <Stat label={t('off')} n={offBaseline.length} tone={offBaseline.length > 0 ? 'warn' : null} />
      </dl>

      <section aria-labelledby="radar-watch" className="flex flex-col gap-2">
        <h3 id="radar-watch" className="text-xs font-black text-muted">
          {t('watch')}
        </h3>
        {watch.length === 0 ? (
          <p className="text-xs text-muted">{t('watchNone')}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {watch.slice(0, SHOWN).map(({ item, riskySystems, riskyVersions }) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={selected === item.id}
                  onClick={() => onSelect(item.id)}
                  className={cn(
                    'group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                    selected === item.id && 'bg-surface',
                  )}
                >
                  <span aria-hidden className="relative grid size-3 place-items-center">
                    <span className="absolute size-3 animate-ping rounded-full bg-st-rejected/40 motion-reduce:hidden" />
                    <span className={cn('size-2.5 rounded-full', LEVEL_META[item.level].bar)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{item.name}</span>
                    <span className="block text-[11px] text-muted">
                      {t('riskyVersions', { versions: riskyVersions.join(', ') })}
                    </span>
                  </span>
                  <span className="text-[11px] font-bold whitespace-nowrap text-st-rejected tabular-nums">
                    {tc('systems', { n: riskySystems })}
                  </span>
                  <ChevronRight
                    aria-hidden
                    className="size-3.5 text-muted transition-transform group-hover:translate-x-0.5"
                  />
                </button>
              </li>
            ))}
            {watch.length > SHOWN ? (
              <li className="px-2 text-[11px] text-muted">{t('more', { n: watch.length - SHOWN })}</li>
            ) : null}
          </ul>
        )}
      </section>

      {offBaseline.length > 0 ? (
        <section aria-labelledby="off-baseline" className="flex flex-col gap-2">
          <h3 id="off-baseline" className="text-xs font-black text-muted">
            {tc('offBaseline', { n: offBaseline.length })}
          </h3>
          <ul className="flex flex-wrap gap-1.5">
            {offBaseline.map((u) => (
              <li
                key={u.technology.id}
                title={u.installs.map((i) => `${i.system.name} ${i.version}`).join(', ')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold',
                  u.flagged && 'bg-st-rejected/10 text-st-rejected',
                )}
              >
                {u.technology.name}
                <span className="font-medium text-muted tabular-nums">{u.systems}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted">{t('offHint')}</p>
        </section>
      ) : null}
    </aside>
  )
}

function Stat({ label, n, tone = null }: { label: string; n: number; tone?: 'danger' | 'warn' | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="order-2 text-[11px] leading-tight text-muted">{label}</dt>
      <dd
        className={cn(
          'order-1 text-2xl font-black tabular-nums',
          tone === 'danger' ? 'text-st-rejected' : tone === 'warn' ? 'text-st-needs' : 'text-foreground',
        )}
      >
        {n}
      </dd>
    </div>
  )
}
