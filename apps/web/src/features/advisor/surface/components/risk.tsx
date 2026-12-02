'use client'

import { CircleHelp } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import { CitationChips, ClaimSupportTag, UngroundedBadge } from '../../claim-item'
import { claimAnchor, claimsOf, type SurfaceClaim, type SurfaceNode } from '../a2ui'
import { useOutline, useSurface } from '../context'

const LEVEL = { high: 3, medium: 2, low: 1 } as const

/** 확신도: 막대 셋 + 글자 */
function Confidence({ value }: { value: SurfaceClaim['confidence'] }) {
  const t = useTranslations('advisor.claim.confidence')
  const n = LEVEL[value]
  return (
    <span className="inline-flex items-center gap-2 text-xs font-bold whitespace-nowrap text-muted">
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn('w-1 rounded-full', i <= n ? 'bg-primary' : 'bg-border')}
            style={{ height: `${4 + i * 3}px` }}
          />
        ))}
      </span>
      {t(value)}
    </span>
  )
}

/** 확인할 질문은 물음표로 끝나는 리스크 주장(검증된 주장 본문 그대로) */
const isQuestion = (c: SurfaceClaim) => /[?？]\s*$/.test(c.statement)

const cell =
  'px-3 py-3 align-top md:first:pl-4 max-md:flex max-md:items-start max-md:gap-3 max-md:px-0 max-md:py-1 max-md:before:w-16 max-md:before:shrink-0 max-md:before:text-xs max-md:before:font-bold max-md:before:text-muted max-md:before:content-[attr(data-label)]'

export function RiskTableView({ node }: { node: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const ts = useTranslations('advisor.surface.table')
  const { data, attachmentName } = useSurface()
  const outline = useOutline()
  const claims = claimsOf(data, node.component.claims)
  if (claims.length === 0) return null
  const split = node.component.showQuestions === true
  const questions = split ? claims.filter(isQuestion) : []
  const risks = split ? claims.filter((c) => !isQuestion(c)) : claims
  const Sub = `h${Math.min(4, outline.level)}` as 'h3'
  return (
    <div className="flex flex-col gap-4 py-3">
      {risks.length > 0 ? (
        <table className="w-full border-separate border-spacing-0 text-sm max-md:block">
          <thead className="max-md:hidden">
            <tr className="text-left text-xs font-bold text-muted">
              <th scope="col" className="border-b px-3 py-2 pl-4">
                {ts('risk')}
              </th>
              <th scope="col" className="border-b px-3 py-2">
                {ts('confidence')}
              </th>
              <th scope="col" className="border-b px-3 py-2">
                {ts('citations')}
              </th>
            </tr>
          </thead>
          <tbody className="max-md:flex max-md:flex-col max-md:gap-3">
            {risks.map((c, i) => (
              <tr
                key={c.key}
                id={claimAnchor(c.key)}
                tabIndex={-1}
                style={{ '--d': `${Math.min(i, 8) * 50}ms` } as CSSProperties}
                className="m-rise scroll-mt-24 focus:outline-none md:hover:bg-surface-2/60 [&>td]:border-b max-md:flex max-md:flex-col max-md:rounded-xl max-md:border max-md:p-3 max-md:[&>td]:border-b-0"
              >
                <td data-label={ts('risk')} className={cell}>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-[11px] font-bold text-muted">{c.key}</span>
                      <span className="font-bold text-foreground">{c.statement}</span>
                    </span>
                    <p className="text-sm leading-relaxed whitespace-pre-line text-muted">{c.rationale}</p>
                  </div>
                </td>
                <td data-label={ts('confidence')} className={cell}>
                  <Confidence value={c.confidence} />
                </td>
                <td data-label={ts('citations')} className={cell}>
                  <div className="flex flex-col items-start gap-1.5">
                    {!c.grounded ? <UngroundedBadge /> : null}
                    <ClaimSupportTag claim={c} />
                    <CitationChips claim={c} attachmentName={attachmentName} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {questions.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-link/40 bg-link/[0.03] p-4">
          <Sub className="text-sm font-black text-brand">{t('questions')}</Sub>
          <ol className="flex flex-col gap-3">
            {questions.map((c) => (
              <li
                key={c.key}
                id={claimAnchor(c.key)}
                tabIndex={-1}
                className="flex scroll-mt-24 gap-3 focus:outline-none"
              >
                <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0 text-link" />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className="text-sm font-bold text-foreground">
                    <span className="mr-2 font-mono text-[11px] text-muted">{c.key}</span>
                    {c.statement}
                  </p>
                  <p className="text-xs leading-relaxed text-muted">{c.rationale}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Confidence value={c.confidence} />
                    {!c.grounded ? <UngroundedBadge /> : null}
                    <ClaimSupportTag claim={c} />
                  </div>
                  <CitationChips claim={c} attachmentName={attachmentName} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  )
}
