'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { type CSSProperties, type KeyboardEvent, useId, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { LEVEL_META, LEVELS, type BaselineLevel } from '@/shared/ui/level-badge'
import { blipRadius, layoutRadar, polar, RADAR_RADIUS, RADAR_SIZE } from './radar-layout'

type Usage = Schemas['UsageTechnologyDto']

export interface RadarItem {
  id: string
  technologyId: string
  name: string
  versionLabel: string
  level: BaselineLevel
  /** 대분류 이름 — 부채꼴 */
  sector: string
  conflict: boolean
}

const STROKE: Record<BaselineLevel, string> = {
  standard: 'stroke-st-accepted',
  allowed: 'stroke-st-review',
  assess: 'stroke-st-waiver',
  sunset: 'stroke-st-needs',
  prohibited: 'stroke-st-rejected',
}

const FILL: Record<BaselineLevel, string> = {
  standard: 'fill-st-accepted',
  allowed: 'fill-st-review',
  assess: 'fill-st-waiver',
  sunset: 'fill-st-needs',
  prohibited: 'fill-st-rejected',
}

/** 좌우 부채꼴 이름이 잘리지 않게 그림 양옆에 더 두는 폭 */
const SIDE = 120

/**
 * 점 하나가 보여 줄 사용 현황: 그 수준에 해당하는 설치만(같은 기술의 표준 점과 금지 점이 따로 보이게).
 * 해당 설치가 없으면 undefined — 속 빈 점
 */
export function usageAt(
  usage: Usage | undefined,
  level: BaselineLevel,
): { systems: number; flagged: boolean } | undefined {
  const installs = (usage?.installs ?? []).filter((i) => i.baseline?.level === level)
  if (installs.length === 0) return undefined
  return {
    systems: new Set(installs.map((i) => i.system.id)).size,
    flagged: installs.some((i) => i.flagged),
  }
}

/** 점 하나가 튀어나오는 간격 */
const STAGGER_MS = 18

/**
 * 049 기술 레이더: 고리 = 채택 수준(가운데 표준 → 바깥 금지), 부채꼴 = 기술 대분류.
 * 점 크기 = 그 기술을 쓰는 시스템 수, 붉은 물결 = 위반·지원 종료(임박)·취약점이 있는 설치
 */
export function RadarChart({
  items,
  usage,
  selected,
  dim,
  onSelect,
}: {
  items: RadarItem[]
  usage: ReadonlyMap<string, Usage>
  selected: string | null
  dim: (item: RadarItem) => boolean
  onSelect: (id: string) => void
}) {
  const t = useTranslations('baselines.radar.chart')
  const tl = useTranslations('baselines.levels')
  const gradient = useId()
  const [hover, setHover] = useState<string | null>(null)
  const sectorKeys = [...new Set(items.map((i) => i.sector))]
  const { rings, sectors, blips } = layoutRadar(items, sectorKeys)
  const byId = new Map(items.map((i) => [i.id, i]))
  const focus = hover ?? selected
  const half = RADAR_SIZE / 2

  const keyed = (id: string) => (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onSelect(id)
  }

  return (
    <figure className="relative mx-auto w-full max-w-[1180px]">
      <svg
        viewBox={`${-half - SIDE} ${-half} ${RADAR_SIZE + 2 * SIDE} ${RADAR_SIZE}`}
        className="h-auto w-full select-none"
        role="group"
        aria-label={t('label')}
      >
        <defs>
          <radialGradient id={`${gradient}-bg`}>
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${gradient}-sweep`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        <circle r={RADAR_RADIUS} fill={`url(#${gradient}-bg)`} />
        {/* 고리: 바깥부터 그려 안쪽이 위에 */}
        {/* 고리마다 그 수준 색을 옅게 — 점이 어느 고리에 있는지 색으로도 읽힌다 */}
        {[...LEVELS].reverse().map((level) => (
          <g key={level}>
            <circle r={rings[level].outer} className="fill-background" />
            <circle
              r={rings[level].outer}
              className={cn(FILL[level], STROKE[level])}
              fillOpacity={0.07}
              strokeOpacity={0.45}
              strokeWidth={1.5}
            />
          </g>
        ))}
        {/* 훑는 빛 — 레이더 느낌. 움직임 줄이기면 멈춘다 */}
        <g className="m-radar-sweep" aria-hidden>
          <path
            d={`M0 0 L${RADAR_RADIUS} 0 A${RADAR_RADIUS} ${RADAR_RADIUS} 0 0 0 ${polar(Math.PI / 2 - 0.7, RADAR_RADIUS).x} ${polar(Math.PI / 2 - 0.7, RADAR_RADIUS).y} Z`}
            fill={`url(#${gradient}-sweep)`}
          />
        </g>
        {/* 부채꼴 경계와 이름 */}
        {sectors.length > 1
          ? sectors.map((s) => {
              const edge = polar(s.start, RADAR_RADIUS)
              return (
                <line
                  key={s.key}
                  x1={0}
                  y1={0}
                  x2={edge.x}
                  y2={edge.y}
                  className="stroke-border"
                  strokeDasharray="3 5"
                  aria-hidden
                />
              )
            })
          : null}
        {sectors.map((s) => {
          const mid = (s.start + s.end) / 2
          const at = polar(mid, RADAR_RADIUS + 22)
          return (
            <text
              key={`label-${s.key}`}
              x={at.x}
              y={at.y}
              textAnchor={Math.abs(at.x) < 20 ? 'middle' : at.x > 0 ? 'start' : 'end'}
              dominantBaseline="middle"
              className="fill-foreground text-[15px] font-black"
            >
              {s.key}
            </text>
          )
        })}
        {/* 고리 이름: 12시 방향 위에 */}
        {LEVELS.map((level) => {
          const { inner, outer } = rings[level]
          return (
            <text
              key={`ring-${level}`}
              x={0}
              y={-(inner + outer) / 2}
              textAnchor="middle"
              dominantBaseline="middle"
              className={cn(
                'pointer-events-none fill-current stroke-background text-[12px] font-black tracking-wider',
                LEVEL_META[level].tone,
              )}
              // SVG 글자는 색 클래스만으로 칠해지지 않는다 — 고리 선 위에서도 읽히게 배경색 테두리
              strokeWidth={4}
              paintOrder="stroke"
              aria-hidden
            >
              {tl(level)}
            </text>
          )
        })}

        {blips.map((b, i) => {
          const item = byId.get(b.id)
          if (!item) return null
          const used = usageAt(usage.get(item.technologyId), item.level)
          const r = blipRadius(used?.systems ?? 0)
          const faded = dim(item)
          const active = focus === b.id
          const label = [
            item.name,
            item.versionLabel,
            tl(item.level),
            used ? t('systems', { n: used.systems }) : t('unused'),
            used?.flagged ? t('flagged') : null,
          ]
            .filter(Boolean)
            .join(' · ')
          return (
            <g
              key={b.id}
              transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}
              role="button"
              tabIndex={0}
              aria-label={label}
              aria-pressed={selected === b.id}
              onClick={() => onSelect(b.id)}
              onKeyDown={keyed(b.id)}
              onPointerEnter={() => setHover(b.id)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(b.id)}
              onBlur={() => setHover(null)}
              className={cn(
                'cursor-pointer outline-none transition-opacity duration-300',
                faded && 'opacity-15',
              )}
            >
              {used?.flagged && !faded ? (
                <circle
                  r={r}
                  className="m-blip-ping fill-none stroke-st-rejected"
                  strokeWidth={3}
                  aria-hidden
                />
              ) : null}
              <circle
                r={r}
                style={{ '--d': `${i * STAGGER_MS}ms` } as CSSProperties}
                className={cn(
                  'm-blip-in transition-[stroke-width]',
                  used ? FILL[item.level] : 'fill-background',
                  used?.flagged
                    ? 'stroke-st-rejected'
                    : used
                      ? 'stroke-background'
                      : LEVEL_META[item.level].tone,
                  !used && 'stroke-current',
                )}
                strokeWidth={active ? 4 : used ? 2 : 2.5}
              />
              {active ? (
                <circle r={r + 5} className="fill-none stroke-primary" strokeWidth={2} aria-hidden />
              ) : null}
            </g>
          )
        })}

        {/* 점마다 기술 이름 — 가리키지 않아도 읽힌다. 오른쪽 절반은 오른쪽에, 왼쪽 절반은 왼쪽에 */}
        <g className="pointer-events-none" aria-hidden>
          {blips.map((b) => {
            const item = byId.get(b.id)
            if (!item || focus === b.id) return null
            const used = usageAt(usage.get(item.technologyId), item.level)
            const r = blipRadius(used?.systems ?? 0)
            const right = b.x >= 0
            return (
              <text
                key={`name-${b.id}`}
                x={b.x + (right ? r + 5 : -r - 5)}
                y={b.y}
                textAnchor={right ? 'start' : 'end'}
                dominantBaseline="middle"
                className={cn(
                  'stroke-background text-[12px] transition-opacity duration-300',
                  used ? 'fill-foreground font-bold' : 'fill-muted font-medium',
                  dim(item) && 'opacity-15',
                )}
                strokeWidth={4}
                paintOrder="stroke"
              >
                {item.name}
              </text>
            )
          })}
        </g>

        {/* 고른·가리킨 점 이름표 — 맨 위에 그린다 */}
        {(() => {
          const b = blips.find((x) => x.id === focus)
          const item = b ? byId.get(b.id) : undefined
          if (!b || !item) return null
          const used = usageAt(usage.get(item.technologyId), item.level)
          const r = blipRadius(used?.systems ?? 0)
          const right = b.x < half - 60
          const text = used ? `${item.name} · ${t('systems', { n: used.systems })}` : item.name
          const width = text.length * 7.4 + 18
          const x = right ? b.x + r + 8 : b.x - r - 8 - width
          return (
            <g className="pointer-events-none" aria-hidden>
              <rect x={x} y={b.y - 13} width={width} height={26} rx={8} className="fill-foreground" />
              <text
                x={x + 9}
                y={b.y + 1}
                dominantBaseline="middle"
                className="fill-background text-[12px] font-bold"
              >
                {text}
              </text>
            </g>
          )
        })()}
      </svg>
    </figure>
  )
}

/** 범례: 고리 색, 점 크기, 붉은 물결, 속 빈 점 */
export function RadarLegend() {
  const t = useTranslations('baselines.radar.chart')
  const tl = useTranslations('baselines.levels')
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
      {LEVELS.map((level) => (
        <li key={level} className="flex items-center gap-1.5">
          <span aria-hidden className={cn('size-2.5 rounded-full', LEVEL_META[level].bar)} />
          {tl(level)}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="flex items-end gap-0.5">
          <span className="size-1.5 rounded-full bg-muted" />
          <span className="size-2.5 rounded-full bg-muted" />
        </span>
        {t('legendSize')}
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-full ring-2 ring-st-rejected" />
        {t('legendFlagged')}
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-full border-2 border-muted" />
        {t('legendUnused')}
      </li>
    </ul>
  )
}
