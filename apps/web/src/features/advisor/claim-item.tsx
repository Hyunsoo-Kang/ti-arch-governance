'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, FileText, History, ShieldAlert, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { citationHref } from '@/shared/lib/citation-href'
import { SupportTag } from '@/shared/ui/support-tag'

type Claim = Schemas['ClaimDto']

export const STANCE_TONE: Record<string, string> = {
  recommend: 'bg-st-accepted/12 text-st-accepted',
  avoid: 'bg-danger/10 text-danger',
  consider: 'bg-st-waiver/12 text-st-waiver',
}

/** 권고 주장 하나(FR-002·FR-003·FR-007): 확신도·입장·기준선 근거/AI 의견·충돌·인용 칩·자료 쪽을 글로도 보인다 */
export function ClaimItem({
  claim,
  attachmentName,
  id,
  className,
}: {
  claim: Claim
  attachmentName?: (id: string) => string
  /** 결과 화면 동작이 이 주장으로 옮겨 갈 때 쓰는 앵커(009) */
  id?: string
  className?: string
}) {
  const t = useTranslations('advisor.claim')
  return (
    <li
      id={id}
      tabIndex={id ? -1 : undefined}
      className={cn(
        'group relative flex scroll-mt-24 gap-4 py-5 focus:outline-none',
        !claim.grounded && 'opacity-90',
        className,
      )}
    >
      <span className="w-10 shrink-0 pt-0.5 font-mono text-xs font-bold text-muted">{claim.key}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-[15px] leading-relaxed font-bold text-foreground">{claim.statement}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          {claim.stance ? (
            <span className={cn('rounded-full px-2 py-0.5', STANCE_TONE[claim.stance])}>
              {t(`stance.${claim.stance}`)}
            </span>
          ) : null}
          {claim.basis ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5',
                claim.basis === 'baseline' ? 'bg-primary/10 text-primary' : 'bg-surface-2 text-muted',
              )}
            >
              {claim.basis === 'baseline' ? <ShieldCheck aria-hidden className="size-3" /> : null}
              {t(`basis.${claim.basis}`)}
              {claim.baselineVerdict ? ` · ${t(`verdict.${claim.baselineVerdict.status}`)}` : ''}
            </span>
          ) : null}
          {claim.conflict ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-danger">
              <ShieldAlert aria-hidden className="size-3" />
              {t('conflict')}
            </span>
          ) : null}
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">
            {t(`confidence.${claim.confidence}`)}
          </span>
          {!claim.grounded ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-st-waiver px-2 py-0.5 text-st-waiver">
              <AlertTriangle aria-hidden className="size-3" />
              {t('ungrounded')}
            </span>
          ) : null}
          <ClaimSupportTag claim={claim} />
          {claim.changedSince ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-st-review/12 px-2 py-0.5 text-st-review">
              <History aria-hidden className="size-3" />
              {t('changed')}
            </span>
          ) : null}
        </div>
        <p className="text-sm leading-relaxed whitespace-pre-line text-muted">{claim.rationale}</p>
        <CitationChips claim={claim} attachmentName={attachmentName} />
      </div>
    </li>
  )
}

/** 인용 칩·자료 쪽·제외 수(007과 같은 모양). 009 결과 화면 표에서도 쓴다 */
export function CitationChips({
  claim,
  attachmentName,
}: {
  claim: Claim
  attachmentName?: (id: string) => string
}) {
  const t = useTranslations('advisor.claim')
  if (claim.citations.length === 0 && claim.sourceRefs.length === 0 && claim.removedCount === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {claim.citations.map((c) => {
        const href = citationHref(c.ref)
        const body = (
          <>
            <span className="font-mono">{c.ref}</span>
            {c.title ? <span className="max-w-48 truncate font-medium text-muted">{c.title}</span> : null}
            {c.verdict === 'superseded' ? (
              <span className="rounded-full bg-st-waiver/15 px-1.5 text-[10px] text-st-waiver">
                {t('superseded', { n: c.currentVersionNo ?? 0 })}
              </span>
            ) : null}
          </>
        )
        return href ? (
          <Link
            key={c.ref}
            href={href}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border bg-surface px-2 py-1 text-xs font-bold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            {body}
          </Link>
        ) : (
          <span
            key={c.ref}
            className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-bold"
          >
            {body}
          </span>
        )
      })}
      {claim.sourceRefs.map((s) => (
        <span
          key={`${s.attachmentId}-${s.page}`}
          className="inline-flex items-center gap-1 rounded-lg bg-action/10 px-2 py-1 text-xs font-bold text-action"
        >
          <FileText aria-hidden className="size-3.5" />
          {t('source', { file: attachmentName?.(s.attachmentId) ?? t('file'), page: s.page })}
        </span>
      ))}
      {claim.removedCount > 0 ? (
        <span className="text-[11px] text-muted">{t('removed', { n: claim.removedCount })}</span>
      ) : null}
    </div>
  )
}

/** "근거 없음" 표시(007과 같은 모양) */
export function UngroundedBadge() {
  const t = useTranslations('advisor.claim')
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-st-waiver px-2 py-0.5 text-[11px] font-bold text-st-waiver">
      <AlertTriangle aria-hidden className="size-3" />
      {t('ungrounded')}
    </span>
  )
}

/** 011 인용 뒷받침이 낮으면 "근거 약함"·"확인 필요"(판정이 없거나 뒷받침되면 없음) */
export function ClaimSupportTag({ claim }: { claim: Pick<Claim, 'support'> }) {
  if (!claim.support) return null
  return (
    <SupportTag
      level={claim.support.level}
      probability={claim.support.probability}
      model={claim.support.model}
    />
  )
}
