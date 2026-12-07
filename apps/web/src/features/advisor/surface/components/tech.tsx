'use client'

import { ArrowRight, Ban, Clock, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import { citationHref } from '@/shared/lib/citation-href'
import { CitationChips, ClaimSupportTag, STANCE_TONE, GroundBadge } from '../../claim-item'
import { claimAnchor, claimsOf, type SurfaceClaim, type SurfaceNode } from '../a2ui'
import { useSurface } from '../context'

type Verdict = NonNullable<SurfaceClaim['baselineVerdict']>['status']

const VERDICT: Record<Verdict, { tone: string; Icon: typeof Ban }> = {
  standard: { tone: 'bg-st-accepted/12 text-st-accepted', Icon: ShieldCheck },
  allowed: { tone: 'bg-st-accepted/12 text-st-accepted', Icon: ShieldCheck },
  assess: { tone: 'bg-st-review/12 text-st-review', Icon: ShieldQuestion },
  sunset: { tone: 'bg-st-waiver/15 text-st-waiver', Icon: Clock },
  sunset_overdue: { tone: 'bg-danger/10 text-danger', Icon: Clock },
  forbidden: { tone: 'bg-danger/10 text-danger', Icon: Ban },
}

/** 금지·퇴출 판정 = 피할 기술(카탈로그 AlternativesCompare 규칙과 같음) */
const BLOCKED = new Set<Verdict>(['forbidden', 'sunset', 'sunset_overdue'])

/** 기준선 판정 칩: 색과 함께 글자·아이콘으로도 읽힌다(FR-015) */
function VerdictChip({ verdict }: { verdict: SurfaceClaim['baselineVerdict'] }) {
  const t = useTranslations('advisor.claim.verdict')
  const tc = useTranslations('advisor.claim')
  const ts = useTranslations('advisor.surface.table')
  if (!verdict) return <span className="text-xs text-muted">{ts('noVerdict')}</span>
  const { tone, Icon } = VERDICT[verdict.status]
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap',
          tone,
        )}
      >
        <Icon aria-hidden className="size-3" />
        {t(verdict.status)}
        {verdict.versions ? (
          <span className="font-mono font-medium opacity-80">· {verdict.versions}</span>
        ) : null}
      </span>
      {verdict.versionUnclear ? (
        <span className="text-[10px] font-bold text-st-needs">{tc('versionUnclear')}</span>
      ) : null}
    </span>
  )
}

const techName = (c: SurfaceClaim) =>
  c.technology ? [c.technology.name, c.technology.version].filter(Boolean).join(' ') : c.key

/** 판정 칸은 놓인 자리가 넓으면 표, 좁으면(결과 목차 옆 등) 이름표가 붙은 카드(같은 DOM, 읽기 순서 유지) */
const cell =
  'px-3 py-3 align-top @3xl:first:pl-4 @max-3xl:flex @max-3xl:items-start @max-3xl:gap-3 @max-3xl:px-0 @max-3xl:py-1 @max-3xl:before:w-20 @max-3xl:before:shrink-0 @max-3xl:before:text-xs @max-3xl:before:font-bold @max-3xl:before:text-muted @max-3xl:before:content-[attr(data-label)]'

export function TechVerdictTableView({ node }: { node: SurfaceNode }) {
  const ts = useTranslations('advisor.surface.table')
  const tc = useTranslations('advisor.claim')
  const { data, attachmentName } = useSurface()
  const claims = claimsOf(data, node.component.claims)
  if (claims.length === 0) return null
  return (
    <div className="@container">
      <table className="my-3 w-full border-separate border-spacing-0 text-sm @max-3xl:block">
        <thead className="@max-3xl:hidden">
          <tr className="text-left text-xs font-bold text-muted">
            <th scope="col" className="border-b px-3 py-2 pl-4">
              {ts('technology')}
            </th>
            <th scope="col" className="border-b px-3 py-2">
              {ts('stance')}
            </th>
            <th scope="col" className="border-b px-3 py-2">
              {ts('verdict')}
            </th>
            <th scope="col" className="border-b px-3 py-2">
              {ts('citations')}
            </th>
          </tr>
        </thead>
        <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-3">
          {claims.map((c, i) => {
            const status = c.baselineVerdict?.status
            return (
              <tr
                key={c.key}
                id={claimAnchor(c.key)}
                tabIndex={-1}
                style={{ '--d': `${Math.min(i, 8) * 50}ms` } as CSSProperties}
                className={cn(
                  'm-rise scroll-mt-24 transition-colors focus:outline-none @3xl:hover:bg-surface-2/60 [&>td]:border-b',
                  '@max-3xl:flex @max-3xl:flex-col @max-3xl:rounded-xl @max-3xl:border @max-3xl:p-3 @max-3xl:[&>td]:border-b-0',
                  status && BLOCKED.has(status) && 'bg-danger/[0.03] @max-3xl:border-danger/30',
                )}
              >
                <td data-label={ts('technology')} className={cell}>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-[11px] font-bold text-muted">{c.key}</span>
                      <span className="text-[15px] font-black text-foreground">{techName(c)}</span>
                    </span>
                    <span className="leading-relaxed text-foreground">{c.statement}</span>
                    <details className="text-muted">
                      <summary className="cursor-pointer text-xs font-bold hover:text-foreground">
                        {ts('more')}
                      </summary>
                      <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{c.rationale}</p>
                    </details>
                  </div>
                </td>
                <td data-label={ts('stance')} className={cell}>
                  {c.stance ? (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap',
                        STANCE_TONE[c.stance],
                      )}
                    >
                      {tc(`stance.${c.stance}`)}
                    </span>
                  ) : null}
                </td>
                <td data-label={ts('verdict')} className={cell}>
                  <div className="flex flex-col items-start gap-1.5">
                    <VerdictChip verdict={c.baselineVerdict} />
                    {c.conflict ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-danger">
                        <ShieldAlert aria-hidden className="size-3" />
                        {tc('conflict')}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td data-label={ts('citations')} className={cell}>
                  <div className="flex flex-col items-start gap-1.5">
                    <GroundBadge claim={c} />
                    <ClaimSupportTag claim={c} />
                    <CitationChips claim={c} attachmentName={attachmentName} />
                    {c.grounded && c.citations.length === 0 && c.sourceRefs.length === 0 ? (
                      <span className="text-xs text-muted">{ts('noCitation')}</span>
                    ) : null}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** 피할 기술 → 대체 후보. 후보는 같은 권고에서 권장된 기술 주장(검증된 데이터만) */
export function AlternativesCompareView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface.alternatives')
  const { data, attachmentName } = useSurface()
  const claims = claimsOf(data, node.component.claims)
  if (claims.length === 0) return null
  const recommended = Object.values(data.claims).filter(
    (c) => c.section === 'technologies' && c.stance === 'recommend',
  )
  return (
    <ol className="flex flex-col gap-4 py-4">
      {claims.map((c, i) => {
        const options = recommended.filter((r) => r.key !== c.key)
        const item = c.baselineVerdict?.item ?? null
        const itemHref = item ? citationHref(item) : null
        return (
          <li
            key={c.key}
            id={claimAnchor(c.key)}
            tabIndex={-1}
            style={{ '--d': `${Math.min(i, 8) * 80}ms` } as CSSProperties}
            className="m-rise grid scroll-mt-24 items-stretch gap-3 focus:outline-none md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
          >
            <div className="flex flex-col gap-2 rounded-2xl border border-danger/30 bg-danger/[0.04] p-4">
              <span className="text-[11px] font-bold tracking-wide text-danger">{t('avoid')}</span>
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-muted">{c.key}</span>
                <span className="text-lg font-black text-foreground line-through decoration-danger/50 decoration-2">
                  {techName(c)}
                </span>
                <VerdictChip verdict={c.baselineVerdict} />
              </p>
              <p className="text-sm leading-relaxed text-foreground">{c.statement}</p>
              {item ? (
                <p className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-bold text-muted">{t('verdictItem')}</span>
                  {itemHref ? (
                    <Link
                      href={itemHref}
                      target="_blank"
                      className="rounded-lg border bg-surface px-2 py-0.5 font-mono font-bold hover:border-primary hover:text-primary"
                    >
                      {item}
                    </Link>
                  ) : (
                    <span className="font-mono font-bold">{item}</span>
                  )}
                </p>
              ) : null}
              <GroundBadge claim={c} />
              <ClaimSupportTag claim={c} />
              <CitationChips claim={c} attachmentName={attachmentName} />
            </div>
            <span aria-hidden className="flex items-center justify-center text-muted max-md:rotate-90">
              <ArrowRight className="size-6" />
            </span>
            <div className="flex flex-col gap-2 rounded-2xl border border-st-accepted/30 bg-st-accepted/[0.04] p-4">
              <span className="text-[11px] font-bold tracking-wide text-st-accepted">{t('to')}</span>
              {options.length === 0 ? (
                <p className="text-sm text-muted">{t('none')}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {options.map((r) => (
                    <li key={r.key}>
                      <a
                        href={`#${claimAnchor(r.key)}`}
                        className="group flex flex-col gap-1 rounded-xl px-2 py-1.5 transition-colors hover:bg-st-accepted/10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                      >
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-muted">{r.key}</span>
                          <span className="font-black text-foreground group-hover:text-primary">
                            {techName(r)}
                          </span>
                          <VerdictChip verdict={r.baselineVerdict} />
                        </span>
                        <span className="text-xs leading-relaxed text-muted">{r.statement}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
