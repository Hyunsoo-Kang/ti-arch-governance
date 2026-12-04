import type { Schemas } from '@tig/api-client'
import { CircleDot, GitCompare, History, type LucideIcon, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { VERSION_DOT } from '@/shared/ui/record'
import { NeedsReviewBadge, StatusBadge, type VersionStatus } from '@/shared/ui/status-badge'

export const noticeCls = 'flex items-start gap-2 rounded-xl px-4 py-2.5 text-sm'
export const linkCls = 'font-bold text-link underline-offset-4 hover:underline'
export const panelCls = 'flex flex-col gap-3 rounded-2xl bg-surface p-5'

type DetailNamespace = 'adrs.detail' | 'baselines.detail'

type HistoryEntry = {
  versionNo: number
  status: VersionStatus
  approvedAt: string | null
  createdAt: string
  approvedBy: { name: string }[]
  rejectionReasons: string[]
}

export function Notice({
  icon: Icon,
  tone,
  iconTone,
  children,
}: {
  icon: LucideIcon
  tone: string
  iconTone?: string
  children: ReactNode
}) {
  return (
    <p role="status" className={cn(noticeCls, tone)}>
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', iconTone)} />
      {children}
    </p>
  )
}

/** 새 승인본에 밀려난 옛 버전을 보고 있을 때 최신 승인본으로 안내한다(원칙·기준선·ADR 상세 공통) */
export function SupersededVersionNotice({
  message,
  latestLabel,
  latestHref,
}: {
  message: string
  latestLabel: string
  latestHref: string
}) {
  return (
    <Notice icon={History} tone="bg-st-needs/10" iconTone="text-st-needs">
      <span>
        {message}{' '}
        <Link href={latestHref} className={linkCls}>
          {latestLabel}
        </Link>
      </span>
    </Notice>
  )
}

export function VersionPills({
  namespace,
  versions,
  currentNo,
  hrefOf,
}: {
  namespace: DetailNamespace
  versions: { versionNo: number }[]
  currentNo: number
  hrefOf: (versionNo: number) => string
}) {
  const t = useTranslations(namespace)
  return (
    <span className="flex flex-wrap items-center gap-1">
      {versions.map((v) => {
        const on = v.versionNo === currentNo
        return (
          <Link
            key={v.versionNo}
            href={hrefOf(v.versionNo)}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'rounded-md px-1.5 py-0.5 font-mono text-xs font-bold transition-colors',
              on ? 'bg-primary text-primary-foreground' : 'bg-surface-2 text-muted hover:text-primary',
            )}
          >
            {t('versionLabel', { versionNo: v.versionNo })}
          </Link>
        )
      })}
    </span>
  )
}

export function VersionHistoryPanel({
  namespace,
  versions,
  currentNo,
  hrefOf,
  compareHref,
}: {
  namespace: DetailNamespace
  versions: HistoryEntry[]
  currentNo: number
  hrefOf: (versionNo: number) => string
  compareHref: string
}) {
  const t = useTranslations(namespace)
  const history = [...versions].reverse()
  return (
    <section aria-labelledby="history-title" className={panelCls}>
      <h2 id="history-title" className="flex items-center gap-2 text-base font-black text-brand">
        <History aria-hidden className="size-4" />
        {t('history')}
        <span className="font-mono text-xs font-bold text-muted">{versions.length}</span>
      </h2>
      <ol className="relative flex flex-col">
        {history.map((v, i) => {
          const on = v.versionNo === currentNo
          return (
            <li key={v.versionNo} className="relative flex gap-3 pb-3 last:pb-0">
              {i < history.length - 1 ? (
                <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-px bg-border" />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  'relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-surface',
                  VERSION_DOT[v.status] ?? 'bg-muted',
                )}
              />
              <div className="min-w-0 flex-1">
                <Link
                  href={hrefOf(v.versionNo)}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    '-mx-1.5 flex flex-wrap items-center gap-2 rounded-lg px-1.5 py-0.5 text-sm hover:text-primary',
                    on && 'bg-background font-bold',
                  )}
                >
                  <span className="font-mono text-xs">{t('versionLabel', { versionNo: v.versionNo })}</span>
                  <StatusBadge status={v.status} />
                  <span className="text-xs text-muted">{formatKstDate(v.approvedAt ?? v.createdAt)}</span>
                </Link>
                {v.approvedBy.length > 0 ? (
                  <p className="mt-0.5 text-xs text-muted">
                    {t('approvedBy', { names: v.approvedBy.map((u) => u.name).join(', ') })}
                  </p>
                ) : null}
                {v.rejectionReasons.map((reason, ri) => (
                  <p key={ri} className="mt-0.5 flex gap-1 text-xs text-st-rejected">
                    <Undo2 aria-hidden className="mt-0.5 size-3 shrink-0" />
                    {reason}
                  </p>
                ))}
              </div>
            </li>
          )
        })}
      </ol>
      {versions.length > 1 ? (
        <Link
          href={compareHref}
          className="inline-flex items-center gap-1.5 self-start text-xs font-bold text-link hover:underline"
        >
          <GitCompare aria-hidden className="size-3.5" />
          {t('compare')}
        </Link>
      ) : null}
    </section>
  )
}

export function ReferencedByList({
  links,
  title,
  none,
  hidden,
}: {
  links: Schemas['LinkDto'][]
  title: string
  none: string
  hidden: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-1.5 text-xs font-bold text-muted">
        <CircleDot aria-hidden className="size-3.5" />
        {title}
        <span className="font-mono">{links.length}</span>
      </h3>
      {links.length === 0 ? (
        <p className="text-xs text-muted">{none}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {links.map((link) => (
            <li key={link.citation} className="flex min-w-0 items-center gap-2 text-sm">
              <span className="font-mono text-xs font-bold">{link.citation}</span>
              <span className={cn('min-w-0 truncate', !link.accessible && 'text-muted italic')}>
                {link.accessible ? link.title : hidden}
              </span>
              {link.needsReview ? <NeedsReviewBadge /> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
