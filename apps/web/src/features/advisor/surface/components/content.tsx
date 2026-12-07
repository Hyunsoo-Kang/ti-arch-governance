'use client'

import { ShieldOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { ClaimItem } from '../../claim-item'
import { SupportCounts, supportOf, VerifiedDial } from '../../verified-dial'
import { claimAnchor, claimsOf, resolve, type SurfaceNode } from '../a2ui'
import { useSurface } from '../context'
import { STAGE_META } from '../../stage-badge'
import { TONE } from './layout'

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null)

export function SummaryView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const { data, stage } = useSurface()
  const summary = text(resolve(data, node.component.text))
  if (!summary) return null
  return (
    <div className="flex flex-col gap-3 py-4">
      <p className={cn('font-mono text-xs font-bold tracking-[0.3em]', STAGE_META[stage].text)}>
        {t(`eyebrow.${stage}`)}
      </p>
      <p className="text-xl leading-relaxed font-bold text-foreground">{summary}</p>
    </div>
  )
}

export function ScopeNoteView({ node }: { node: SurfaceNode }) {
  const { data } = useSurface()
  const note = text(resolve(data, node.component.text))
  if (!note) return null
  return (
    <p className="flex items-start gap-2 py-2 text-sm text-st-waiver">
      <ShieldOff aria-hidden className="mt-0.5 size-4 shrink-0" />
      {note}
    </p>
  )
}

interface Stats {
  total: number
  verified: number
  removed: number
}

function isStats(value: unknown): value is Stats {
  if (value === null || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return typeof v.total === 'number' && typeof v.verified === 'number' && typeof v.removed === 'number'
}

export function DialView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.result')
  const { data } = useSurface()
  const stats = resolve(data, node.component.stats)
  if (!isStats(stats)) return null
  return (
    <div className="flex flex-col items-center gap-3 py-4 sm:flex-row sm:gap-6">
      <VerifiedDial verified={stats.verified} total={stats.total} />
      <div className="flex flex-col items-center gap-2 sm:items-start">
        <p className="max-w-sm text-center text-xs leading-relaxed text-muted sm:text-left">
          {t('dialNote', { verified: stats.verified, total: stats.total, removed: stats.removed })}
        </p>
        <SupportCounts support={supportOf(Object.values(data.claims))} />
      </div>
    </div>
  )
}

/** 강조 문구 + 가리키는 검증된 주장(문구만 떠돌지 않게 주장 본문을 함께 보인다) */
export function HighlightView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const { data, attachmentName } = useSurface()
  const [claim] = claimsOf(data, node.component.claim ? [node.component.claim] : [])
  if (!claim) return null
  const tone = TONE[node.component.tone ?? 'info']
  const label = text(resolve(data, node.component.text))
  return (
    <figure className={cn('my-3 overflow-hidden rounded-2xl border pl-4', tone.soft)}>
      <figcaption className={cn('flex items-center gap-2 pt-4 pr-4 text-base font-black', tone.text)}>
        {tone.Icon ? <tone.Icon aria-hidden className="size-4 shrink-0" /> : null}
        <span className="sr-only">{t('highlight')}</span>
        {label ?? claim.key}
      </figcaption>
      <ul className="pr-4">
        <ClaimItem
          claim={claim}
          id={claimAnchor(claim.key)}
          attachmentName={attachmentName}
          className="pt-3"
        />
      </ul>
    </figure>
  )
}
