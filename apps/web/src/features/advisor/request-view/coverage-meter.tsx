'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import { coverageSegments, TIERS } from '../advice-sections'
import { GENERAL_HATCH, TIER_META, TierDot } from '../ground-tier'

type Coverage = Schemas['CoverageDto']

const VERDICT_TONE: Record<Coverage['level'], string> = {
  grounded: 'text-st-accepted',
  thin: 'text-st-needs',
  none: 'text-st-draft',
}

/** 충족도(047): 등급별 주장 수를 쌓은 막대 + 범례 + 수준 한 줄. 조각이 차례로 자라난다(움직임 줄이기면 멈춤) */
export function CoverageMeter({ coverage }: { coverage: Coverage }) {
  const t = useTranslations('advisor.tier')
  const segments = coverageSegments(coverage.counts)
  const total = TIERS.reduce((sum, tier) => sum + coverage.counts[tier], 0)
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className={cn('text-sm font-black', VERDICT_TONE[coverage.level])}>
          {t(`level.${coverage.level}`)}
        </span>
        <span className="font-mono text-[11px] font-bold text-muted tabular-nums">
          {t('claims', { n: total })}
        </span>
      </figcaption>
      <div
        role="img"
        aria-label={t('barLabel', {
          parts: segments.map((s) => `${t(`name.${s.tier}`)} ${s.count}`).join(', ') || t('noClaims'),
        })}
        className="relative h-3 overflow-hidden rounded-full bg-surface-2"
      >
        {segments.map((s, i) => (
          <span
            key={s.tier}
            className={cn(
              'm-grow-x absolute inset-y-0 border-r-2 border-surface last:border-r-0',
              TIER_META[s.tier].fill,
            )}
            style={
              {
                left: `${s.offset}%`,
                width: `${s.share}%`,
                '--d': `${200 + i * 140}ms`,
                ...(s.tier === 'general' ? GENERAL_HATCH : {}),
              } as CSSProperties
            }
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {TIERS.map((tier, i) => {
          const n = coverage.counts[tier]
          return (
            <li
              key={tier}
              style={{ '--d': `${300 + i * 60}ms` } as CSSProperties}
              className="m-rise flex items-center gap-1.5 text-[11px]"
            >
              {/* 0개인 등급은 흐리게 — 글자 투명도 대신 색으로(명도 대비 유지) */}
              <TierDot tier={tier} className={n === 0 ? 'opacity-40' : undefined} />
              <span className={cn('truncate font-bold', n === 0 ? 'text-muted' : 'text-foreground')}>
                {t(`name.${tier}`)}
              </span>
              <span className="ml-auto font-mono text-muted tabular-nums">{n}</span>
            </li>
          )
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted">{t(`verdict.${coverage.level}`)}</p>
    </figure>
  )
}
