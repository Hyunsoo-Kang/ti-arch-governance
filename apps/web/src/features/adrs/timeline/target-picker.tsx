'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import type { DivisionCode } from '@/shared/lib/divisions'
import DynamicText from '@/shared/ui/motion/dynamic-text'
import { QueryError } from '@/shared/ui/query-error'
import { Skeleton } from '@/shared/ui/skeleton'
import { SystemCombobox } from '@/shared/ui/system-combobox'
import { type CategoryOption, TechnologyCombobox } from '@/shared/ui/technology-combobox'
import { adrQueries } from '../queries'
import { TARGET_KINDS, type TargetKind, type TimelineTarget, topRefs } from './timeline-model'

export type SystemDivision = { code: DivisionCode; name: string }

const SUGGESTIONS = 8
const ROTATE_MS = 2000
const CLOUD_SKELETON = ['w-[160px]', 'w-[90px]', 'w-[120px]', 'w-[70px]', 'w-[110px]', 'w-[80px]'] as const

export function TargetPicker({
  categories,
  systemDivisions,
  onPick,
}: {
  categories: CategoryOption[]
  systemDivisions: SystemDivision[]
  onPick: (target: TimelineTarget) => void
}) {
  const t = useTranslations('adrs.timeline')
  const [picking, setPicking] = useState<TargetKind>('technology')
  const [featured, setFeatured] = useState(0)
  const [paused, setPaused] = useState(false)
  const [grown, setGrown] = useState(false)
  const recent = useQuery(adrQueries.timelineSuggestions())
  const items = topRefs(
    (recent.data?.items ?? []).map((i) => (picking === 'technology' ? i.technologies : i.systems)),
    SUGGESTIONS,
  )
  const current = items.length > 0 ? items[featured % items.length] : undefined
  const max = Math.max(1, ...items.map((i) => i.count))

  // 막대는 목록이 보일 때(대상 종류를 바꿀 때마다) 0에서 차오른다
  useEffect(() => {
    if (items.length === 0) return
    setGrown(false)
    const id = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setGrown(true)))
    return () => window.cancelAnimationFrame(id)
  }, [picking, items.length])

  // 문장 속 대상을 1위부터 차례로 넘긴다. 마우스를 올리면 멈추고, 움직임 줄이기 설정이면 넘기지 않는다
  useEffect(() => {
    if (paused || items.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setTimeout(() => setFeatured((f) => f + 1), ROTATE_MS)
    return () => window.clearTimeout(id)
  }, [featured, paused, items.length])
  const rows = Math.ceil(items.length / 2)

  return (
    <div className="flex flex-1 flex-col gap-8 pt-2">
      <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-labelledby="pick-title"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <p className="font-mono text-xs font-bold tracking-[0.3em] text-link">{t('pickEyebrow')}</p>
          <h2
            id="pick-title"
            className="mt-3 text-4xl leading-[1.12] font-black tracking-tight text-brand xl:text-5xl"
          >
            {/* 이름 줄은 한 줄로 고정: 이름 길이가 바뀌어도 아래가 밀리지 않는다 */}
            <span className="block whitespace-nowrap">
              {current ? (
                <button
                  type="button"
                  onClick={() => onPick({ kind: picking, id: current.id, name: current.name })}
                  className="inline text-link decoration-[3px] underline-offset-[10px] hover:underline focus-visible:underline focus-visible:outline-none"
                >
                  {/* 이름이 글자 단위로 바뀌는 동안에도 이름과 보이는 글이 어긋나지 않게 낭독용 글을 따로 둔다 */}
                  <span className="sr-only">{t('openTimeline', { name: current.name })}</span>
                  <span aria-hidden>
                    <DynamicText text={current.name} />
                  </span>
                </button>
              ) : (
                <span className="text-link">{picking === 'system' ? t('system') : t('technology')}</span>
              )}
              {t('pickParticle')}
            </span>
            <span className="block">{t('pickSentence')}</span>
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">{t('pickHint')}</p>
        </section>

        <section className="flex flex-col gap-4">
          <div role="radiogroup" aria-label={t('pick')} className="flex gap-6">
            {TARGET_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={picking === kind}
                onClick={() => {
                  setPicking(kind)
                  setFeatured(0)
                }}
                className={cn(
                  'border-b-2 pb-1 text-sm font-black transition-colors',
                  picking === kind
                    ? 'border-brand text-brand'
                    : 'border-transparent text-muted hover:text-foreground',
                )}
              >
                {kind === 'system' ? t('system') : t('technology')}
              </button>
            ))}
          </div>
          {picking === 'system' ? (
            <SystemCombobox
              value={[]}
              max={1}
              divisions={systemDivisions}
              onChange={(next) => {
                const picked = next.at(-1)
                if (picked) onPick({ kind: 'system', id: picked.id, name: picked.name })
              }}
            />
          ) : (
            <TechnologyCombobox
              value={null}
              categories={categories}
              disabled={false}
              label={t('pickTechnology')}
              onChange={(pick) => onPick({ kind: 'technology', id: pick.id, name: pick.name })}
            />
          )}
        </section>
      </div>

      <section aria-labelledby="cloud-title" className="flex flex-1 flex-col border-t pt-6">
        <h3 id="cloud-title" className="text-xs font-bold text-muted">
          {picking === 'system' ? t('topSystems') : t('topTechnologies')}
        </h3>
        {recent.isPending ? (
          <div aria-hidden className="mt-5 flex flex-wrap items-baseline gap-x-8 gap-y-4">
            {CLOUD_SKELETON.map((w) => (
              <Skeleton key={w} className={cn('h-6', w)} />
            ))}
          </div>
        ) : recent.isError ? (
          <QueryError query={recent} compact className="mt-4" />
        ) : items.length === 0 ? (
          <p className="mt-4 text-sm text-muted">{t('noSuggestions')}</p>
        ) : (
          <ol
            style={{ '--rows': rows } as CSSProperties}
            className="mt-3 grid flex-1 gap-x-12 md:grid-flow-col md:grid-cols-2 md:[grid-template-rows:repeat(var(--rows),minmax(3rem,1fr))]"
          >
            {items.map((item, i) => {
              const on = current?.id === item.id
              return (
                <li key={`${picking}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => onPick({ kind: picking, id: item.id, name: item.name })}
                    onMouseEnter={() => {
                      setFeatured(i)
                      setPaused(true)
                    }}
                    onMouseLeave={() => setPaused(false)}
                    className="group grid h-full w-full grid-cols-[2.25rem_minmax(0,1fr)_auto] content-center items-baseline gap-x-3 rounded-lg px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="font-mono text-xs font-bold text-muted tabular-nums">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={cn(
                        'truncate text-base font-bold transition-colors',
                        on ? 'text-link' : 'text-foreground group-hover:text-link',
                      )}
                    >
                      {item.name}
                    </span>
                    <span className="text-xs text-muted tabular-nums">
                      {t('decisions', { count: item.count })}
                    </span>
                    <span
                      aria-hidden
                      className="col-start-2 col-end-4 mt-2 block h-1 overflow-hidden rounded-full bg-surface-2"
                    >
                      <span
                        className={cn(
                          'block h-full rounded-full',
                          on ? 'bg-link' : 'bg-brand/25 group-hover:bg-link/60',
                        )}
                        style={{
                          width: grown ? `${Math.max(6, (item.count / max) * 100)}%` : '0%',
                          // 차오를 때만 차례로 늦추고, 강조 색은 바로 바뀐다
                          transition: `width 700ms cubic-bezier(.2,.8,.2,1) ${grown ? i * 70 : 0}ms, background-color 150ms`,
                        }}
                      />
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
