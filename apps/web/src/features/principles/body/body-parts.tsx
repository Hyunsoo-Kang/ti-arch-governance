import {
  Building2,
  Check,
  ListChecks,
  type LucideIcon,
  ShieldAlert,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import {
  type Actionable,
  citedHref,
  type LinkView,
  PRACTICE_ICON,
  type PracticeKind,
  responseRows,
} from './body-model'

export const reveal =
  'animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none'
export const revealDelay = (i: number): CSSProperties => ({ animationDelay: `${60 + i * 70}ms` })

const PRACTICE_TONE: Record<PracticeKind, { box: string; badge: string; mark: string }> = {
  dos: { box: 'bg-st-accepted/8 ring-st-accepted/20', badge: 'bg-st-accepted', mark: 'text-st-accepted' },
  donts: { box: 'bg-st-rejected/7 ring-st-rejected/20', badge: 'bg-st-rejected', mark: 'text-st-rejected' },
}

export function CitedBy({ title, links }: { title: string; links: LinkView[] }) {
  const t = useTranslations('principles.detail')
  if (links.length === 0) return null
  return (
    <div className="mt-4">
      <p className="text-xs font-bold text-muted">{title}</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {links.map((link) => {
          const href = link.accessible ? citedHref(link.citation) : null
          const body = (
            <>
              <span className="font-mono font-bold">{link.citation}</span>
              <span className={cn('max-w-56 truncate', !link.accessible && 'text-muted italic')}>
                {link.accessible ? link.title : t('hidden')}
              </span>
            </>
          )
          return (
            <li key={link.citation}>
              {href ? (
                <Link
                  href={href}
                  className="inline-flex min-h-8 items-center gap-2 rounded-full bg-background px-3 py-1 text-xs shadow-sm transition-colors hover:text-link focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  {body}
                </Link>
              ) : (
                <span className="inline-flex min-h-8 items-center gap-2 rounded-full bg-background px-3 py-1 text-xs">
                  {body}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function SectionHead({ id, n, title, lead }: { id: string; n: number; title: string; lead?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="font-mono text-xs font-semibold tracking-[0.2em] text-muted tabular-nums"
        >
          {String(n).padStart(2, '0')}
        </span>
        <h2 id={id} className="text-lg font-black tracking-tight text-brand">
          {title}
        </h2>
        <span aria-hidden className="h-px min-w-6 flex-1 bg-border" />
      </div>
      {lead ? <p className="pl-8 text-xs text-muted">{lead}</p> : null}
    </div>
  )
}

export function Empty({ label }: { label?: string } = {}) {
  const t = useTranslations('principles.body')
  return <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted">{label ?? t('empty')}</p>
}

/** 한다(✓)·하지 않는다(✗) 한 쪽. 색만이 아니라 아이콘과 제목으로 구분한다 */
export function PracticeList({
  kind,
  items,
  compact = false,
  headingLevel = 'h3',
}: {
  kind: PracticeKind
  items: string[]
  compact?: boolean
  headingLevel?: 'h3' | 'h4'
}) {
  const t = useTranslations('principles.body')
  const Icon = PRACTICE_ICON[kind]
  const tone = PRACTICE_TONE[kind]
  const Heading = headingLevel
  return (
    <div className={cn('min-w-0 rounded-2xl ring-1 ring-inset', tone.box, compact ? 'p-3.5' : 'p-5')}>
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className={cn(
            'grid shrink-0 place-items-center rounded-full text-background',
            tone.badge,
            compact ? 'size-6' : 'size-7',
          )}
        >
          <Icon strokeWidth={3} className={compact ? 'size-3.5' : 'size-4'} />
        </span>
        <Heading className="text-sm font-black text-foreground">{t(kind)}</Heading>
        <span className="ml-auto font-mono text-xs font-semibold text-muted tabular-nums">
          {t('count', { count: items.length })}
        </span>
      </div>
      {items.length === 0 ? (
        <p className={cn('text-sm text-muted', compact ? 'mt-3' : 'mt-4')}>
          {kind === 'donts' ? t('dontsNone') : t('empty')}
        </p>
      ) : (
        <ul className={cn('flex flex-col', compact ? 'mt-2.5 gap-1.5' : 'mt-4 gap-3')}>
          {items.map((item, i) => (
            <li
              key={i}
              className={cn('flex gap-2.5 leading-relaxed', compact ? 'text-[14px]' : 'text-[15px]')}
            >
              <Icon aria-hidden strokeWidth={2.5} className={cn('mt-1 size-4 shrink-0', tone.mark)} />
              <span className="sr-only">{kind === 'dos' ? t('doMark') : t('dontMark')}</span>
              <span className="min-w-0 break-words">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function CheckList({ items, compact = false }: { items: string[]; compact?: boolean }) {
  const t = useTranslations('principles.body')
  if (items.length === 0) return <Empty />
  return (
    <ol className={cn('flex flex-col', compact ? 'gap-1.5' : 'gap-2')}>
      {items.map((item, i) => (
        <li
          key={i}
          className={cn(
            'flex items-start gap-3 rounded-xl bg-surface transition-colors hover:bg-surface-2',
            compact ? 'px-2.5 py-2 text-[14px] leading-6' : 'px-4 py-3.5 text-[15px]',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'grid shrink-0 place-items-center rounded-lg bg-background font-mono text-xs font-bold text-link tabular-nums shadow-sm',
              compact ? 'h-6 min-w-8' : 'h-7 min-w-9',
            )}
          >
            Q{i + 1}
          </span>
          <span className="sr-only">{t('checkNo', { n: i + 1 })}</span>
          <span className={cn('min-w-0 break-words', compact ? '' : 'pt-0.5 leading-relaxed')}>{item}</span>
        </li>
      ))}
    </ol>
  )
}

export function Glance({
  body,
  scope,
  hasException,
  requirement = false,
}: {
  body: Actionable
  scope?: string | undefined
  hasException: boolean
  /** 요구사항 원칙(061)이면 대응 전략 칩을 보인다 */
  requirement?: boolean
}) {
  const t = useTranslations('principles.body')
  const ExceptionIcon = hasException ? ShieldAlert : ShieldCheck
  const items: {
    key: string
    href?: string
    icon: LucideIcon
    tone: string
    label: string
    prefix?: string
    value?: number
  }[] = requirement
    ? [
        {
          key: 'dos',
          href: '#body-practice',
          icon: Check,
          tone: 'text-st-accepted',
          label: t('requirement.glanceDetails'),
          value: body.dos.length,
        },
        {
          key: 'checks',
          href: '#body-checks',
          icon: ListChecks,
          tone: 'text-link',
          label: t('glanceChecks'),
          value: body.checks.length,
        },
        {
          key: 'response',
          href: '#body-response',
          icon: Target,
          tone: 'text-link',
          label: t('glanceResponse'),
          value: responseRows(body.response),
        },
        ...(scope
          ? [{ key: 'scope', icon: Building2, tone: 'text-muted', prefix: t('glanceScope'), label: scope }]
          : []),
      ]
    : [
        {
          key: 'dos',
          href: '#body-practice',
          icon: Check,
          tone: 'text-st-accepted',
          label: t('glanceDos'),
          value: body.dos.length,
        },
        {
          key: 'donts',
          href: '#body-practice',
          icon: X,
          tone: 'text-st-rejected',
          label: t('glanceDonts'),
          value: body.donts.length,
        },
        {
          key: 'checks',
          href: '#body-checks',
          icon: ListChecks,
          tone: 'text-link',
          label: t('glanceChecks'),
          value: body.checks.length,
        },
        {
          key: 'exceptions',
          href: '#body-exceptions',
          icon: ExceptionIcon,
          tone: hasException ? 'text-st-needs' : 'text-link',
          label: hasException ? t('glanceException') : t('glanceNoException'),
        },
        ...(scope
          ? [{ key: 'scope', icon: Building2, tone: 'text-muted', prefix: t('glanceScope'), label: scope }]
          : []),
      ]
  const chip =
    'inline-flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-semibold text-foreground/85'
  return (
    <ul aria-label={t('glance')} className="flex flex-wrap items-center gap-1.5">
      {items.map(({ key, href, icon: Icon, tone, label, prefix, value }) => {
        const inner = (
          <>
            <Icon aria-hidden strokeWidth={2.25} className={cn('size-3.5 shrink-0', tone)} />
            {prefix ? <span className="text-muted">{prefix}</span> : null}
            <span>{label}</span>
            {value === undefined ? null : (
              <span className="font-mono text-[13px] font-bold text-foreground tabular-nums">{value}</span>
            )}
          </>
        )
        return (
          <li key={key}>
            {href ? (
              <a
                href={href}
                className={cn(
                  chip,
                  'transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                )}
              >
                {inner}
              </a>
            ) : (
              <span className={chip}>{inner}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function ColumnHead({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h3
      id={id}
      className="sticky top-0 z-10 flex items-center gap-2 bg-background pb-1 text-[13px] font-black text-brand"
    >
      {children}
      <span aria-hidden className="h-px min-w-4 flex-1 bg-border" />
    </h3>
  )
}
