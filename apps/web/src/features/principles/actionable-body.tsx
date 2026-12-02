import type { Schemas } from '@tig/api-client'
import {
  Check,
  Cpu,
  FileClock,
  type LucideIcon,
  Quote,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'

export type Actionable = Schemas['PrincipleActionableDto']
type LinkView = Schemas['LinkDto']

export const IMPACT_KEYS = ['organization', 'technology', 'cost'] as const
export const IMPACT_ICONS: Record<(typeof IMPACT_KEYS)[number], LucideIcon> = {
  organization: Users,
  technology: Cpu,
  cost: Wallet,
}
const IMPACT_COLS = ['', '', 'sm:grid-cols-2', 'sm:grid-cols-3'] as const
const LEGACY_FIELDS = ['statement', 'rationale', 'implications'] as const

const reveal =
  'animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none'
const delay = (i: number): CSSProperties => ({ animationDelay: `${60 + i * 70}ms` })

/** 실행형 본문의 모든 글(검색·스니펫) */
export function actionableText(a: Actionable): string {
  return [
    a.statement,
    a.problem,
    ...a.benefits,
    ...a.dos,
    ...a.donts,
    ...a.checks,
    a.exceptions.conditions,
    a.exceptions.process,
    ...IMPACT_KEYS.map((k) => a.impacts[k]),
  ].join(' ')
}

/** 인용(`ADR-0003@v1`) → 그 산출물 화면 */
function hrefOf(citation: string): string | null {
  const match = /^((ADR|REV)-[A-Z0-9-]+)@v(\d+)/.exec(citation)
  if (!match) return null
  const [, code, type, versionNo] = match
  return `/${type === 'ADR' ? 'adrs' : 'reviews'}/${code}?v=${versionNo}`
}

function CitedBy({ title, links }: { title: string; links: LinkView[] }) {
  const t = useTranslations('principles.detail')
  if (links.length === 0) return null
  return (
    <div className="mt-4">
      <p className="text-xs font-bold text-muted">{title}</p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {links.map((link) => {
          const href = link.accessible ? hrefOf(link.citation) : null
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

function SectionHead({ id, n, title, lead }: { id: string; n: number; title: string; lead?: string }) {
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

function Empty() {
  const t = useTranslations('principles.body')
  return <p className="text-sm text-muted">{t('empty')}</p>
}

/** 한다(✓)·하지 않는다(✗) 한 쪽. 색만이 아니라 아이콘과 제목으로 구분한다 */
export function PracticeList({
  kind,
  items,
  compact = false,
  headingLevel = 'h3',
}: {
  kind: 'dos' | 'donts'
  items: string[]
  compact?: boolean
  headingLevel?: 'h3' | 'h4'
}) {
  const t = useTranslations('principles.body')
  const Icon = kind === 'dos' ? Check : X
  const Heading = headingLevel
  const tone =
    kind === 'dos'
      ? { box: 'bg-st-accepted/8 ring-st-accepted/20', badge: 'bg-st-accepted', icon: 'text-st-accepted' }
      : { box: 'bg-st-rejected/7 ring-st-rejected/20', badge: 'bg-st-rejected', icon: 'text-st-rejected' }
  return (
    <div className={cn('min-w-0 rounded-2xl ring-1 ring-inset', tone.box, compact ? 'p-4' : 'p-5')}>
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
        <ul className={cn('flex flex-col', compact ? 'mt-3 gap-2' : 'mt-4 gap-3')}>
          {items.map((item, i) => (
            <li
              key={i}
              className={cn('flex gap-2.5 leading-relaxed', compact ? 'text-[14px]' : 'text-[15px]')}
            >
              <Icon aria-hidden strokeWidth={2.5} className={cn('mt-1 size-4 shrink-0', tone.icon)} />
              <span className="sr-only">{kind === 'dos' ? t('doMark') : t('dontMark')}</span>
              <span className="min-w-0 break-words">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** 번호 붙은 준수 확인 질문 */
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
            compact ? 'px-3 py-2.5 text-[14px]' : 'px-4 py-3.5 text-[15px]',
          )}
        >
          <span
            aria-hidden
            className="grid h-7 min-w-9 shrink-0 place-items-center rounded-lg bg-background font-mono text-xs font-bold text-link tabular-nums shadow-sm"
          >
            Q{i + 1}
          </span>
          <span className="sr-only">{t('checkNo', { n: i + 1 })}</span>
          <span className="min-w-0 pt-0.5 leading-relaxed break-words">{item}</span>
        </li>
      ))}
    </ol>
  )
}

/** 원칙 상세의 실행형 본문(`principle@2`) */
export function ActionableBody({ body, referencedBy }: { body: Actionable; referencedBy: LinkView[] }) {
  const t = useTranslations('principles.body')
  const reviews = referencedBy.filter((l) => l.citation.startsWith('REV-'))
  const adrs = referencedBy.filter((l) => l.citation.startsWith('ADR-'))
  const impacts = IMPACT_KEYS.filter((k) => body.impacts[k].trim())
  const { conditions, process } = body.exceptions
  const hasException = Boolean(conditions.trim() || process.trim())

  return (
    <div className="flex flex-col gap-12">
      <section
        aria-labelledby="body-statement"
        className={cn('relative overflow-hidden rounded-3xl bg-sky/70 px-6 py-8 sm:px-10 sm:py-10', reveal)}
      >
        <Quote
          aria-hidden
          strokeWidth={1}
          className="pointer-events-none absolute -top-3 -right-2 size-36 rotate-180 text-link/8"
        />
        <h2
          id="body-statement"
          className="flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-link"
        >
          {t('statement')}
        </h2>
        {body.statement.trim() ? (
          <p className="relative mt-4 max-w-[34em] text-[1.375rem] leading-[1.55] font-semibold tracking-[-0.015em] text-balance text-foreground sm:text-[1.75rem]">
            {body.statement}
          </p>
        ) : (
          <div className="mt-4">
            <Empty />
          </div>
        )}
      </section>

      <section aria-labelledby="body-why" className={cn('flex flex-col gap-5', reveal)} style={delay(1)}>
        <SectionHead id="body-why" n={1} title={t('why')} />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <h3 className="text-xs font-bold tracking-wide text-muted">{t('problem')}</h3>
            {body.problem.trim() ? (
              <p className="mt-2 text-[15px] leading-7 break-words whitespace-pre-line text-foreground/90">
                {body.problem}
              </p>
            ) : (
              <div className="mt-2">
                <Empty />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold tracking-wide text-muted">{t('benefits')}</h3>
            {body.benefits.length === 0 ? (
              <div className="mt-2">
                <Empty />
              </div>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {body.benefits.map((item, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                    <span
                      aria-hidden
                      className="grid size-7 shrink-0 place-items-center rounded-lg bg-link/10 text-link"
                    >
                      <Sparkles strokeWidth={1.75} className="size-3.5" />
                    </span>
                    <span className="min-w-0 pt-0.5 break-words">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="body-practice" className={cn('flex flex-col gap-5', reveal)} style={delay(2)}>
        <SectionHead id="body-practice" n={2} title={t('practice')} />
        <div className="grid gap-4 md:grid-cols-2">
          <PracticeList kind="dos" items={body.dos} />
          <PracticeList kind="donts" items={body.donts} />
        </div>
      </section>

      <section aria-labelledby="body-checks" className={cn('flex flex-col gap-5', reveal)} style={delay(3)}>
        <SectionHead id="body-checks" n={3} title={t('checks')} lead={t('checksLead')} />
        <CheckList items={body.checks} />
        <CitedBy title={t('usedByReviews')} links={reviews} />
      </section>

      <section
        aria-labelledby="body-exceptions"
        className={cn('flex flex-col gap-5', reveal)}
        style={delay(4)}
      >
        <SectionHead id="body-exceptions" n={4} title={t('exceptions')} />
        <div className="rounded-2xl bg-surface p-5 sm:p-6">
          {hasException ? (
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
              <dt className="text-xs font-bold text-muted sm:pt-1">{t('conditions')}</dt>
              <dd className="text-[15px] leading-7 break-words whitespace-pre-line">
                {conditions.trim() || <span className="text-muted">{t('empty')}</span>}
              </dd>
              <dt className="text-xs font-bold text-muted sm:pt-1">{t('process')}</dt>
              <dd className="text-[15px] leading-7 break-words whitespace-pre-line">
                {process.trim() || t('processDefault')}
              </dd>
            </dl>
          ) : (
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-background text-link shadow-sm"
              >
                <ShieldCheck strokeWidth={1.75} className="size-5" />
              </span>
              <div>
                <p className="font-bold">{t('noException')}</p>
                <p className="text-xs text-muted">{t('noExceptionHint')}</p>
              </div>
            </div>
          )}
          <CitedBy title={t('exceptionAdrs')} links={adrs} />
        </div>
      </section>

      <section aria-labelledby="body-impacts" className={cn('flex flex-col gap-5', reveal)} style={delay(5)}>
        <SectionHead id="body-impacts" n={5} title={t('impacts')} />
        {impacts.length === 0 ? (
          <Empty />
        ) : (
          <dl
            className={cn(
              'grid divide-y rounded-2xl border sm:divide-x sm:divide-y-0',
              IMPACT_COLS[impacts.length],
            )}
          >
            {impacts.map((key) => {
              const Icon = IMPACT_ICONS[key]
              return (
                <div key={key} className="flex min-w-0 flex-col gap-2 p-5">
                  <dt className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Icon aria-hidden strokeWidth={1.75} className="size-4 text-link" />
                    {t(`impact.${key}`)}
                  </dt>
                  <dd className="text-sm leading-6 break-words whitespace-pre-line text-foreground/85">
                    {body.impacts[key]}
                  </dd>
                </div>
              )
            })}
          </dl>
        )}
      </section>
    </div>
  )
}

/** "이전 형식" 표시 */
export function LegacyBadge({ className }: { className?: string }) {
  const t = useTranslations('principles.body')
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-bold text-muted',
        className,
      )}
    >
      <FileClock aria-hidden strokeWidth={1.75} className="size-3.5" />
      {t('legacy')}
    </span>
  )
}

/** 이전 형식(`principle@1`) 본문: 서술·근거·시사점 */
export function LegacyBody({
  version,
}: {
  version: Pick<Schemas['PrincipleVersionDto'], 'statement' | 'rationale' | 'implications'>
}) {
  const t = useTranslations('principles')
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <LegacyBadge />
        <p className="text-xs text-muted">{t('body.legacyHint')}</p>
      </div>
      {LEGACY_FIELDS.map((field) => (
        <section key={field} aria-labelledby={`${field}-title`}>
          <h2 id={`${field}-title`} className="text-sm font-black tracking-wide text-muted">
            {t(`editor.field.${field}.label`)}
          </h2>
          {version[field].trim() ? (
            <Markdown source={version[field]} className="mt-2" />
          ) : (
            <p className="mt-2 text-sm text-muted">{t('detail.emptyField')}</p>
          )}
        </section>
      ))}
    </div>
  )
}

/** 카탈로그용 짧은 실행형 본문: 한다/하지 않는다·확인 질문 */
export function ActionableCompact({ body, idPrefix }: { body: Actionable; idPrefix: string }): ReactNode {
  const t = useTranslations('principles.body')
  return (
    <div className="flex flex-col gap-8">
      <section aria-label={t('practice')} className="grid gap-3 md:grid-cols-2">
        <PracticeList kind="dos" items={body.dos} compact />
        <PracticeList kind="donts" items={body.donts} compact />
      </section>
      <section aria-labelledby={`${idPrefix}-checks`}>
        <h3 id={`${idPrefix}-checks`} className="mb-3 text-sm font-bold text-foreground">
          {t('checks')}
        </h3>
        <CheckList items={body.checks} compact />
      </section>
    </div>
  )
}
