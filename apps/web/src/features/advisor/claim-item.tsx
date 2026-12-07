'use client'

import type { Schemas } from '@tig/api-client'
import {
  AlertTriangle,
  FileText,
  Hash,
  History,
  Minus,
  Plus,
  Radar,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { citationHref } from '@/shared/lib/citation-href'
import { SupportTag } from '@/shared/ui/support-tag'
import { TierTag } from './ground-tier'

type Claim = Schemas['ClaimDto']

export const STANCE_TONE: Record<string, string> = {
  recommend: 'bg-st-accepted/12 text-st-accepted',
  avoid: 'bg-danger/10 text-danger',
  consider: 'bg-st-waiver/12 text-st-waiver',
}

/** 권고 주장 하나(FR-002·FR-003·FR-007, 047): 근거 등급·관심사·입장·기준선·충돌·인용 칩·자료 쪽·공개 사실·장단점 */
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
      className={cn('group relative flex scroll-mt-24 gap-4 py-5 focus:outline-none', className)}
    >
      <span className="w-10 shrink-0 pt-0.5 font-mono text-xs font-bold text-muted">{claim.key}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-[15px] leading-relaxed font-bold text-foreground">{claim.statement}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <GroundBadge claim={claim} />
          {claim.concern ? <ConcernLabel name={claim.concern} /> : null}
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
              {claim.baselineVerdict?.versions ? ` (${claim.baselineVerdict.versions})` : ''}
              {claim.baselineVerdict?.versionUnclear ? ` · ${t('versionUnclear')}` : ''}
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
          <ClaimSupportTag claim={claim} />
          {claim.changedSince ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-st-review/12 px-2 py-0.5 text-st-review">
              <History aria-hidden className="size-3" />
              {t('changed')}
            </span>
          ) : null}
        </div>
        <p className="text-sm leading-relaxed whitespace-pre-line text-muted">{claim.rationale}</p>
        <ProsCons claim={claim} />
        <ClaimFacts facts={claim.facts} />
        <CitationChips claim={claim} attachmentName={attachmentName} />
      </div>
    </li>
  )
}

/** 근거 등급(047). 등급이 없는 옛 권고는 "근거 없음"만 보인다 — 같은 뜻을 두 번 쓰지 않는다 */
export function GroundBadge({ claim }: { claim: Pick<Claim, 'tier' | 'grounded'> }) {
  if (claim.tier) return <TierTag tier={claim.tier} className="text-[11px] font-bold" />
  return claim.grounded ? null : <UngroundedBadge />
}

export function ConcernLabel({ name }: { name: string }) {
  const t = useTranslations('advisor.claim')
  return (
    <span className="inline-flex items-center gap-0.5 px-1 text-muted">
      <Hash aria-hidden className="size-3" />
      <span className="sr-only">{t('concern')} </span>
      {name}
    </span>
  )
}

/** 시스템이 붙인 공개 사실(지원 종료·최신 버전·취약점·서버 구성). AI가 쓴 글과 구분되게 작게 */
export function ClaimFacts({ facts }: { facts: readonly string[] | undefined }) {
  const t = useTranslations('advisor.claim')
  if (!facts || facts.length === 0) return null
  return (
    <ul aria-label={t('facts')} className="flex flex-col gap-1 rounded-lg bg-st-superseded/5 px-3 py-2">
      {facts.map((f) => (
        <li key={f} className="flex items-start gap-2 text-xs leading-relaxed text-foreground/80">
          <Radar aria-hidden className="mt-0.5 size-3.5 shrink-0 text-st-superseded" />
          {f}
        </li>
      ))}
    </ul>
  )
}

/** 제안 방향의 장점·단점(047) */
function ProsCons({ claim }: { claim: Pick<Claim, 'pros' | 'cons'> }) {
  const t = useTranslations('advisor.claim')
  const pros = claim.pros ?? []
  const cons = claim.cons ?? []
  if (pros.length === 0 && cons.length === 0) return null
  const column = (kind: 'pros' | 'cons', items: string[]) =>
    items.length === 0 ? null : (
      <div className="flex flex-col gap-1">
        <p className={cn('text-[11px] font-black', kind === 'pros' ? 'text-st-accepted' : 'text-danger')}>
          {t(kind)}
        </p>
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-1.5 text-xs leading-relaxed text-foreground">
              {kind === 'pros' ? (
                <Plus aria-hidden className="mt-0.5 size-3 shrink-0 text-st-accepted" strokeWidth={3} />
              ) : (
                <Minus aria-hidden className="mt-0.5 size-3 shrink-0 text-danger" strokeWidth={3} />
              )}
              {item}
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {column('pros', pros)}
      {column('cons', cons)}
    </div>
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

function UngroundedBadge() {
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
