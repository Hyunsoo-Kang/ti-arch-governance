'use client'

import type { Schemas } from '@tig/api-client'
import {
  ArrowUpRight,
  Check,
  CircleHelp,
  Compass,
  FilePlus2,
  History,
  type LucideIcon,
  Repeat2,
  Route,
  Sparkles,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useId } from 'react'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { GENERAL_HATCH, TIER_META, TierDot } from '../ground-tier'

type Claim = Schemas['ClaimDto']
type Concern = Schemas['ConcernDto']
type Experience = Schemas['ExperienceDto']
type AssumptionCheck = Schemas['AssumptionCheckDto']
type Ref = NonNullable<Schemas['AiRequestDto']['basedOn']>

const stagger = (i: number, step = 45) => ({ '--d': `${Math.min(i, 10) * step}ms` }) as CSSProperties

const EXPERIENCE_TONE: Record<
  Experience['level'],
  { bg: string; text: string; fill: string; Icon: LucideIcon }
> = {
  familiar: { bg: 'bg-st-accepted/8', text: 'text-st-accepted', fill: 'bg-st-accepted', Icon: Route },
  partial: { bg: 'bg-st-waiver/10', text: 'text-st-waiver', fill: 'bg-st-waiver', Icon: Compass },
  new: { bg: 'bg-danger/8', text: 'text-danger', fill: 'bg-danger', Icon: Sparkles },
}

/**
 * 해 본 유형인가(047): RFP든 사전영업이든 맨 위에서 먼저 보인다. 관심사마다 한 칸 — 사내 기록이 있으면 채우고 없으면 빗금.
 * 처음이거나 일부만 해 본 일이면 처음인 관심사와 먼저 정할 빈칸을 내밀고, 빈칸은 ADR 초안으로 바로 잇는다
 */
export function ExperiencePanel({
  experience,
  concerns,
  gaps,
  onPick,
  onDraft,
}: {
  experience: Experience
  concerns: readonly Concern[]
  gaps: readonly Claim[]
  onPick: (key: string) => void
  onDraft?: ((keys: string[]) => void) | undefined
}) {
  const t = useTranslations('advisor.experience')
  const tg = useTranslations('advisor.grounding')
  const headingId = useId()
  const { level } = experience
  const tone = EXPERIENCE_TONE[level]
  const known = new Set(experience.known)
  const counted = [...experience.known, ...experience.unknown]
  const total = counted.length
  const firstKey = (name: string) => concerns.find((c) => c.name === name)?.claimKeys[0]
  const familiar = level === 'familiar'
  const showGaps = !familiar && gaps.length > 0
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'm-rise grid gap-6 rounded-2xl',
        tone.bg,
        familiar ? 'p-4 sm:px-5' : 'p-5 sm:p-6',
        showGaps && 'md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
      )}
    >
      <div className={cn('flex min-w-0 flex-col', familiar ? 'gap-2.5' : 'gap-4')}>
        <div className="flex items-center gap-3">
          <span aria-hidden className={cn('relative grid shrink-0 place-items-center', tone.text)}>
            {level === 'new' ? (
              <span className={cn('m-ping absolute inset-0 rounded-full opacity-30', tone.fill)} />
            ) : null}
            <span
              className={cn(
                'relative grid place-items-center rounded-full bg-background',
                familiar ? 'size-8' : 'size-11',
              )}
            >
              <tone.Icon className={familiar ? 'size-4' : 'size-5'} />
            </span>
          </span>
          <div className="flex min-w-0 flex-col">
            <p className="text-[11px] font-black tracking-wide text-muted">{t('eyebrow')}</p>
            <h2
              id={headingId}
              className={cn('leading-snug font-black', tone.text, familiar ? 'text-base' : 'text-2xl')}
            >
              {t(`title.${level}`)}
            </h2>
          </div>
          {total > 0 ? (
            <p className="ml-auto flex shrink-0 flex-col items-end">
              <span className="font-mono text-2xl leading-none font-black text-foreground tabular-nums">
                {experience.known.length}
                <span className="text-base text-muted">/{total}</span>
              </span>
              <span className="text-[10px] font-bold text-muted">{t('ratio')}</span>
            </p>
          ) : null}
        </div>
        {total > 0 ? (
          <div
            role="img"
            aria-label={t('trackLabel', { known: experience.known.length, total })}
            className="flex h-2.5 gap-1"
          >
            {counted.map((name, i) => (
              <span
                key={name}
                title={name}
                className={cn(
                  'm-grow-x h-full flex-1 rounded-full',
                  known.has(name) ? tone.fill : 'bg-foreground/12',
                )}
                style={
                  {
                    '--d': `${150 + i * 70}ms`,
                    ...(known.has(name) ? {} : GENERAL_HATCH),
                  } as CSSProperties
                }
              />
            ))}
          </div>
        ) : null}
        {familiar ? null : (
          <p className="text-sm leading-relaxed text-foreground/80">
            {total > 0 ? t(`body.${level}`, { known: known.size, total }) : t('body.unsplit')}
          </p>
        )}
        {experience.unknown.length > 0 && !familiar ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-black text-muted">{t('unknownTitle')}</p>
            <ul className="flex flex-wrap gap-1.5">
              {experience.unknown.map((name, i) => {
                const key = firstKey(name)
                return (
                  <li key={name} style={stagger(i)} className="m-rise">
                    <button
                      type="button"
                      disabled={!key}
                      onClick={() => (key ? onPick(key) : undefined)}
                      style={GENERAL_HATCH}
                      className="inline-flex h-7 items-center rounded-full bg-background/80 px-3 text-xs font-bold text-foreground transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:pointer-events-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    >
                      {name}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <History aria-hidden className="size-3.5" />
            {experience.similar > 0 ? t('similar', { n: experience.similar }) : t('noSimilar')}
          </span>
          {familiar && experience.unknown.length > 0 ? (
            <span>{t('unknownInline', { names: experience.unknown.join(', ') })}</span>
          ) : null}
        </p>
      </div>
      {showGaps ? (
        <div className="flex min-w-0 flex-col gap-3">
          <p className="flex items-baseline gap-2 text-xs font-black text-muted">
            {tg('gapsTitle')}
            <span className="font-mono tabular-nums">{gaps.length}</span>
          </p>
          <ol className="flex flex-col">
            {gaps.map((g, i) => (
              <li key={g.key} style={stagger(i, 70)} className="m-rise">
                <button
                  type="button"
                  onClick={() => onPick(g.key)}
                  className="group flex w-full items-baseline gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-background/70 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  <span className="shrink-0 font-mono text-2xl leading-none font-black text-muted/50 tabular-nums group-hover:text-brand">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm leading-snug font-bold text-foreground">{g.statement}</span>
                    {g.concern ? (
                      <span className="text-[11px] font-bold text-muted"># {g.concern}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {onDraft ? (
            <Button
              type="button"
              variant="outline"
              className="self-start rounded-full"
              onClick={() => onDraft(gaps.map((g) => g.key))}
            >
              <FilePlus2 aria-hidden className="size-4" />
              {tg('draft')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

/** 관심사 지도(047): 관심사마다 가장 높은 근거 등급. 누르면 그 관심사의 첫 주장으로 옮겨 간다 */
export function ConcernMap({
  concerns,
  onPick,
}: {
  concerns: readonly Concern[]
  onPick: (key: string) => void
}) {
  const t = useTranslations('advisor.grounding')
  const tt = useTranslations('advisor.tier')
  if (concerns.length === 0) return null
  return (
    <nav aria-label={t('mapLabel')} className="flex flex-col gap-2.5">
      <p className="text-xs font-black text-muted">{t('mapTitle')}</p>
      <ul className="flex flex-wrap gap-1.5">
        {concerns.map((c, i) => {
          const first = c.claimKeys[0]
          return (
            <li key={c.name} style={stagger(i)} className="m-rise">
              <button
                type="button"
                disabled={!first}
                onClick={() => (first ? onPick(first) : undefined)}
                title={tt(`name.${c.tier}`)}
                className={cn(
                  'inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs font-bold transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-card focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:pointer-events-none motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                  TIER_META[c.tier].tag,
                  c.gap && 'border border-dashed border-current/50',
                )}
              >
                <TierDot tier={c.tier} />
                <span className="text-foreground">{c.name}</span>
                <span className="sr-only">
                  {tt(`name.${c.tier}`)}
                  {c.gap ? `, ${t('gap')}` : ''}
                </span>
                {c.gap ? (
                  <span aria-hidden className="text-[10px] font-black">
                    {t('gap')}
                  </span>
                ) : null}
                <span aria-hidden className="font-mono text-[10px] opacity-70 tabular-nums">
                  {c.claimKeys.length}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

const CHECK_META: Record<AssumptionCheck['status'], { icon: LucideIcon; tone: string }> = {
  confirmed: { icon: Check, tone: 'bg-st-accepted/12 text-st-accepted' },
  changed: { icon: Repeat2, tone: 'bg-st-needs/12 text-st-needs' },
  unknown: { icon: CircleHelp, tone: 'bg-surface-2 text-st-draft' },
}

/** 사전영업 가정 대조(047 US3): 가정마다 맞음·바뀜·모름 + 메모, 원래 사전영업 권고로 가는 길 */
export function AssumptionChecks({
  checks,
  basedOn,
}: {
  checks: readonly AssumptionCheck[]
  basedOn: Ref | null
}) {
  const t = useTranslations('advisor.assumption')
  const headingId = useId()
  if (checks.length === 0) return null
  const count = (status: AssumptionCheck['status']) => checks.filter((c) => c.status === status).length
  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b pb-3">
        <h2 id={headingId} className="text-lg font-black text-brand">
          {t('title')}
        </h2>
        <span className="text-xs font-bold text-muted">
          {t('summary', {
            confirmed: count('confirmed'),
            changed: count('changed'),
            unknown: count('unknown'),
          })}
        </span>
        {basedOn ? (
          <Link
            href={routes.advisor.detail(basedOn.id)}
            className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
          >
            {t('source', { id: basedOn.displayId })}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        ) : null}
      </div>
      <ol className="divide-y">
        {checks.map((c, i) => {
          const { icon: Icon, tone } = CHECK_META[c.status]
          return (
            <li key={c.key} style={stagger(i)} className="m-rise flex gap-4 py-4">
              <span className="w-10 shrink-0 pt-0.5 font-mono text-xs font-bold text-muted">{c.key}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="text-sm leading-relaxed font-bold text-foreground">{c.statement}</p>
                {c.note ? <p className="text-sm leading-relaxed text-muted">{c.note}</p> : null}
              </div>
              <span
                className={cn(
                  'inline-flex h-6 shrink-0 items-center gap-1 self-start rounded-full px-2 text-[11px] font-black',
                  tone,
                )}
              >
                <Icon aria-hidden className="size-3" strokeWidth={3} />
                {t(`status.${c.status}`)}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
