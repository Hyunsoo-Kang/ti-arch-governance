'use client'

import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import { CitationChips, ClaimItem, STANCE_TONE, UngroundedBadge } from '../../claim-item'
import { claimAnchor, claimsOf, type SurfaceClaim, type SurfaceNode } from '../a2ui'
import { useOutline, useSurface } from '../context'

const SECTION_ORDER = ['principles', 'technologies', 'decisions', 'similar', 'risks'] as const

/** 항목이 하나씩 떠오르는 지연(최대 8개까지만 늘린다) */
const stagger = (i: number) => ({ '--d': `${Math.min(i, 8) * 40}ms` }) as CSSProperties

function Empty() {
  const t = useTranslations('advisor.surface')
  return <p className="py-5 text-sm text-muted">{t('empty')}</p>
}

function Items({ claims, className }: { claims: SurfaceClaim[]; className?: string }) {
  const { attachmentName } = useSurface()
  return (
    <ol className="divide-y">
      {claims.map((c) => (
        <ClaimItem
          key={c.key}
          claim={c}
          id={claimAnchor(c.key)}
          attachmentName={attachmentName}
          className={className}
        />
      ))}
    </ol>
  )
}

function CompactItems({ claims }: { claims: SurfaceClaim[] }) {
  const t = useTranslations('advisor.claim')
  const ts = useTranslations('advisor.surface.table')
  const { attachmentName } = useSurface()
  return (
    <ol className="divide-y">
      {claims.map((c, i) => (
        <li
          key={c.key}
          id={claimAnchor(c.key)}
          tabIndex={-1}
          style={stagger(i)}
          className="m-rise flex scroll-mt-24 flex-col gap-1.5 py-3 focus:outline-none"
        >
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
            <span className="font-mono text-xs font-bold text-muted">{c.key}</span>
            <span className="font-bold text-foreground">{c.statement}</span>
            {c.stance ? (
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', STANCE_TONE[c.stance])}>
                {t(`stance.${c.stance}`)}
              </span>
            ) : null}
            {!c.grounded ? <UngroundedBadge /> : null}
          </p>
          <details className="group text-sm text-muted">
            <summary className="cursor-pointer text-xs font-bold hover:text-foreground">{ts('more')}</summary>
            <p className="mt-1 leading-relaxed whitespace-pre-line">{c.rationale}</p>
          </details>
          <CitationChips claim={c} attachmentName={attachmentName} />
        </li>
      ))}
    </ol>
  )
}

export function ClaimListView({ node }: { node: SurfaceNode }) {
  const { data, attachmentName } = useSurface()
  const claims = claimsOf(data, node.component.claims)
  if (claims.length === 0) return <Empty />
  const variant = node.component.variant
  if (variant === 'compact') return <CompactItems claims={claims} />
  if (variant === 'cards') {
    return (
      <ol className="grid gap-3 py-3 md:grid-cols-2">
        {claims.map((c) => (
          <ClaimItem
            key={c.key}
            claim={c}
            id={claimAnchor(c.key)}
            attachmentName={attachmentName}
            className={cn(
              'm-rise rounded-2xl border bg-surface px-4 py-4 shadow-card transition-shadow hover:shadow-lg',
              c.stance === 'avoid' && 'border-danger/30',
            )}
          />
        ))}
      </ol>
    )
  }
  return <Items claims={claims} />
}

/** 참고할 결정: 왼쪽 선 위의 점으로 이어지는 결정 흐름 */
export function DecisionListView({ node }: { node: SurfaceNode }) {
  const { data } = useSurface()
  const claims = claimsOf(data, node.component.claims)
  if (claims.length === 0) return <Empty />
  return (
    <div className="ml-2 border-l-2 border-border">
      <Items
        claims={claims}
        className="pl-5 before:absolute before:top-6 before:-left-[7px] before:size-3 before:rounded-full before:border-2 before:border-primary before:bg-background"
      />
    </div>
  )
}

export function SimilarListView({ node }: { node: SurfaceNode }) {
  const { data } = useSurface()
  const claims = claimsOf(data, node.component.claims)
  if (claims.length === 0) return <Empty />
  return (
    <Items
      claims={claims}
      className="pl-3 before:absolute before:inset-y-5 before:left-0 before:w-0.5 before:rounded-full before:bg-link/40"
    />
  )
}

/** 시스템이 붙인 나머지 주장. 구역별로 묶고, Section 밖이면 스스로 제목을 단다 */
export function RemainingClaimsView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const tr = useTranslations('advisor.result.sections')
  const { data } = useSurface()
  const outline = useOutline()
  const claims = claimsOf(data, node.component.claims)
  if (claims.length === 0) return null
  const Sub = `h${Math.min(4, outline.level + (outline.inSection ? 0 : 1))}` as 'h3'
  const groups = SECTION_ORDER.map((s) => [s, claims.filter((c) => c.section === s)] as const).filter(
    ([, list]) => list.length > 0,
  )
  const body = (
    <div className="flex flex-col gap-2">
      {groups.map(([section, list]) => (
        <div key={section} className="flex flex-col">
          <Sub className="pt-4 text-xs font-black tracking-wide text-muted">
            {tr(section)}
            <span className="ml-2 font-mono tabular-nums">{t('count', { n: list.length })}</span>
          </Sub>
          <Items claims={list} />
        </div>
      ))}
    </div>
  )
  if (outline.inSection) return body
  const Heading = `h${outline.level}` as 'h2'
  return (
    <section className="m-rise flex flex-col">
      <Heading className="border-b pb-3 text-lg font-black text-brand">{t('sections.remaining')}</Heading>
      {body}
    </section>
  )
}
