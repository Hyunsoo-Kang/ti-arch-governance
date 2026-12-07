'use client'

import type { Schemas } from '@tig/api-client'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleHelp,
  FilePlus2,
  type LucideIcon,
  Repeat2,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type CSSProperties, type ReactNode, useId } from 'react'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import { TIER_META, TierDot } from '../ground-tier'

type Claim = Schemas['ClaimDto']
type Concern = Schemas['ConcernDto']
type Experience = Schemas['ExperienceDto']
type AssumptionCheck = Schemas['AssumptionCheckDto']
type Ref = NonNullable<Schemas['AiRequestDto']['basedOn']>

const stagger = (i: number, step = 45) => ({ '--d': `${Math.min(i, 10) * step}ms` }) as CSSProperties

/** 경험 수준은 머리글 글자색으로만 — 사전영업(노랑)·RFP(파랑) 단계 색과 겹치지 않는다 */
const EXPERIENCE_TEXT: Record<Experience['level'], string> = {
  familiar: 'text-st-accepted',
  partial: 'text-st-waiver',
  new: 'text-danger',
}

/**
 * 해 본 유형인가(047): RFP든 사전영업이든 결과 맨 위. 관심사마다 한 칸 — 사내 기록이 있으면 채우고 없으면 빗금.
 * 처음이거나 일부만 해 본 일이면 처음인 관심사와 먼저 정할 빈칸을 같이 보이고, 빈칸은 ADR 초안으로 바로 잇는다
 */
export function ExperiencePanel({
  experience,
  concerns,
  gaps,
  onPick,
  onDraft,
  map,
}: {
  /** 펼친 안에 함께 둘 관심사 지도 */
  map?: ReactNode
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
  const known = new Set(experience.known)
  const counted = [...experience.known, ...experience.unknown]
  const total = counted.length
  const firstKey = (name: string) => concerns.find((c) => c.name === name)?.claimKeys[0]
  const showGaps = level !== 'familiar' && gaps.length > 0
  const bar =
    total > 0 ? (
      <span
        role="img"
        aria-label={t('ratio', { known: known.size, total })}
        className="flex h-1.5 w-full gap-0.5 sm:w-40"
      >
        {counted.map((name, i) => (
          <span
            key={name}
            title={name}
            className={cn(
              'm-grow-x h-full flex-1 first:rounded-l-full last:rounded-r-full',
              known.has(name) ? 'bg-st-accepted' : 'bg-foreground/15',
            )}
            style={{ '--d': `${100 + i * 50}ms` } as CSSProperties}
          />
        ))}
      </span>
    ) : null
  // 한 줄로 접어 둔다 — 결과 본문이 첫 화면에 들어오게. 펼치면 처음인 관심사·먼저 정할 것·관심사 지도
  return (
    <details className="group m-rise rounded-2xl bg-surface shadow-card">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-5 py-3.5 transition-colors hover:bg-surface-2/40 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none sm:px-6 [&::-webkit-details-marker]:hidden">
        <h2 id={headingId} className={cn('text-base font-black', EXPERIENCE_TEXT[level])}>
          {t(`title.${level}`)}
        </h2>
        {bar}
        {total > 0 ? (
          <span className="text-xs text-muted">{t('ratio', { known: known.size, total })}</span>
        ) : null}
        {showGaps ? (
          <span className="text-xs font-bold text-foreground">
            {tg('gapsTitle')} <span className="font-mono tabular-nums">{gaps.length}</span>
          </span>
        ) : null}
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-muted group-open:text-foreground">
          <span className="group-open:hidden">{t('more')}</span>
          <span className="hidden group-open:inline">{t('less')}</span>
          <ChevronDown
            aria-hidden
            className="size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
          />
        </span>
      </summary>
      <section
        aria-labelledby={headingId}
        className={cn(
          'grid gap-x-8 gap-y-5 border-t px-5 pt-4 pb-5 sm:px-6',
          showGaps && 'md:grid-cols-2',
          'group-open:m-rise',
        )}
      >
        <div className="flex min-w-0 flex-col gap-3">
          {level === 'familiar' ? null : (
            <p className="text-sm leading-relaxed text-foreground/80">
              {total > 0 ? t(`body.${level}`) : t('body.unsplit')}
            </p>
          )}
          {experience.unknown.length > 0 ? (
            <p className="text-sm leading-relaxed text-foreground">
              <span className="font-bold text-muted">{t('unknownTitle')} </span>
              {experience.unknown.map((name, i) => {
                const key = firstKey(name)
                return (
                  <span key={name}>
                    {i > 0 ? ', ' : ''}
                    {key ? (
                      <button
                        type="button"
                        onClick={() => onPick(key)}
                        className="underline decoration-muted/50 underline-offset-4 hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                      >
                        {name}
                      </button>
                    ) : (
                      name
                    )}
                  </span>
                )
              })}
            </p>
          ) : null}
          <p className="text-xs text-muted">
            {experience.similar > 0 ? t('similar', { n: experience.similar }) : t('noSimilar')}
          </p>
        </div>
        {showGaps ? (
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-xs font-bold text-muted">
              {tg('gapsTitle')} <span className="font-mono tabular-nums">{gaps.length}</span>
            </p>
            <ol className="flex flex-col divide-y">
              {gaps.map((g, i) => (
                <li key={g.key}>
                  <button
                    type="button"
                    onClick={() => onPick(g.key)}
                    className="flex w-full items-baseline gap-3 py-2 text-left hover:text-brand focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  >
                    <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{i + 1}.</span>
                    <span className="text-sm leading-snug">{g.statement}</span>
                  </button>
                </li>
              ))}
            </ol>
            {onDraft ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start rounded-full"
                onClick={() => onDraft(gaps.map((g) => g.key))}
              >
                <FilePlus2 aria-hidden className="size-4" />
                {tg('draft')}
              </Button>
            ) : null}
          </div>
        ) : null}
        {map ? <div className="md:col-span-2">{map}</div> : null}
      </section>
    </details>
  )
}

/** 관심사 지도(047): 관심사마다 가장 높은 근거 등급. 누르면 그 관심사의 첫 주장으로 옮겨 간다 */
export function ConcernMap({
  concerns,
  onPick,
  defaultOpen = false,
}: {
  concerns: readonly Concern[]
  onPick: (key: string) => void
  defaultOpen?: boolean
}) {
  const t = useTranslations('advisor.grounding')
  const tt = useTranslations('advisor.tier')
  if (concerns.length === 0) return null
  return (
    <nav aria-label={t('mapLabel')}>
      {/* 관심사가 많으면 칩 묶음이 화면을 차지한다 — 접어 두고 등급 점 줄로 한눈에 보인다 */}
      <details open={defaultOpen} className="group/map">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg py-1 text-xs font-black text-muted transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
          <span>{t('mapTitle')}</span>
          <span aria-hidden className="flex flex-wrap items-center gap-1">
            {concerns.map((c, i) => (
              <TierDot
                key={c.name}
                tier={c.tier}
                className={cn(
                  'm-rise size-2',
                  c.gap && 'ring-1 ring-current/60 ring-offset-1 ring-offset-background',
                )}
                style={stagger(i)}
              />
            ))}
          </span>
          <span className="font-mono font-bold tabular-nums">
            {t('mapCount', { n: concerns.length, gaps: concerns.filter((c) => c.gap).length })}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 transition-transform duration-200 group-open/map:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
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
      </details>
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
