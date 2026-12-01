import type { Schemas } from '@tig/api-client'
import { ArrowRight, TrendingDown, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { formatRate, GradeBadge } from '@/features/compliance/dashboard/grade-marks'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'

type Side = Schemas['CompareSideDto']

const OTHER = /^CMP-\d{4,}$/
const JUDGMENTS = ['compliant', 'noncompliant', 'exception', 'na'] as const

/**
 * 평가 비교(006 FR-042): 같은 평가의 두 버전, 또는 같은 시스템의 다른 회차 평가와 견준다.
 * 준수율 변화, 항목별 판정 변화(이전 → 이후), 사용 기술의 더해짐·빠짐을 보인다.
 */
export default async function ComplianceComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('compliance.views.compare'),
    serverApi(),
  ])
  const { data: detail } = await api.GET('/api/v1/compliance/assessments/{code}', {
    params: { path: { code } },
  })
  if (!detail) notFound()
  if (detail.kind === 'progress' || !detail.versions) redirect(`/compliance/${code}`)
  const numbers = detail.versions.map((v) => v.versionNo)
  const latest = numbers.at(-1) ?? 1
  const one = (key: string) => {
    const v = query[key]
    return Array.isArray(v) ? v[0] : v
  }
  const pick = (key: string, fallback: number) => {
    const n = Number(one(key))
    return numbers.includes(n) ? n : fallback
  }
  const rawOther = one('other')
  const other = rawOther && OTHER.test(rawOther) && rawOther !== code ? rawOther : null
  const b = pick('b', latest)
  const a = other ? pick('a', latest) : pick('a', numbers.filter((n) => n < b).at(-1) ?? b)

  const [{ data: diff, error }, { data: siblings }] = await Promise.all([
    api.GET('/api/v1/compliance/assessments/{code}/compare', {
      params: { path: { code }, query: other ? { from: a, other } : { from: a, to: b } },
    }),
    api.GET('/api/v1/compliance/assessments', {
      params: { query: { systemId: detail.system.id, limit: 100 } },
    }),
  ])
  const others = (siblings?.items ?? []).filter((s) => s.code !== code && s.stage !== 'discarded')

  const judgment = (value: string | null) =>
    value && (JUDGMENTS as readonly string[]).includes(value) ? t(`judgment.${value}`) : t('judgment.none')
  const changed = (diff?.items ?? []).filter((i) => i.change !== 'same')
  const techChanges = diff ? diff.technologies.added.length + diff.technologies.removed.length : 0

  const chipClass = (on: boolean) =>
    cn(
      'grid h-8 min-w-10 place-items-center rounded-full border px-3 font-mono text-xs font-bold',
      on ? 'border-transparent bg-action text-white' : 'text-muted hover:text-foreground',
    )
  const versionPicker = (key: 'a' | 'b', current: number) => (
    <nav aria-label={t(key === 'a' ? 'before' : 'after')} className="flex flex-wrap items-center gap-1.5">
      <span className="w-10 text-xs font-bold text-muted">{t(key === 'a' ? 'before' : 'after')}</span>
      {numbers.map((n) => (
        <Link
          key={n}
          href={
            other
              ? `/compliance/${code}/compare?a=${n}&other=${other}`
              : `/compliance/${code}/compare?a=${key === 'a' ? n : a}&b=${key === 'b' ? n : b}`
          }
          aria-current={n === current ? 'page' : undefined}
          className={chipClass(n === current)}
        >
          {`v${n}`}
        </Link>
      ))}
    </nav>
  )

  return (
    <main className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="flex w-full flex-col gap-6">
        <header className="flex flex-col gap-2">
          <Link
            href={`/compliance/${code}`}
            className="text-sm font-bold text-link underline-offset-4 hover:underline"
          >
            {code} {detail.title}
          </Link>
          <h1 className="text-2xl font-black text-brand">{t('title')}</h1>
          <p className="text-sm text-muted">{detail.system.name}</p>
        </header>

        <div className="flex flex-col gap-3 rounded-2xl border bg-surface p-4">
          <nav aria-label={t('mode')} className="flex flex-wrap items-center gap-1.5">
            <span className="w-10 text-xs font-bold text-muted">{t('with')}</span>
            <Link
              href={`/compliance/${code}/compare`}
              aria-current={other ? undefined : 'page'}
              className={chipClass(!other)}
            >
              {t('versions')}
            </Link>
            {others.map((s) => (
              <Link
                key={s.code}
                href={`/compliance/${code}/compare?other=${s.code}`}
                aria-current={other === s.code ? 'page' : undefined}
                title={s.title}
                className={chipClass(other === s.code)}
              >
                {s.code}
                <span className="ml-1.5 font-sans font-medium opacity-80">
                  {s.campaign?.name ?? t('adhoc')}
                </span>
              </Link>
            ))}
          </nav>
          {versionPicker('a', a)}
          {other ? null : versionPicker('b', b)}
        </div>

        {!diff ? (
          <p
            role="alert"
            className="rounded-xl border border-st-rejected/40 bg-st-rejected/8 px-4 py-3 text-sm"
          >
            {error.detail ?? t('failed')}
          </p>
        ) : (
          <div className="flex flex-col gap-6">
            <RateChange from={diff.from} to={diff.to} />
            {changed.length === 0 && techChanges === 0 ? (
              <p className="text-sm text-muted">{t('noChange')}</p>
            ) : null}
            {changed.length > 0 ? (
              <section aria-labelledby="cmp-compare-items">
                <h2 id="cmp-compare-items" className="text-xs font-bold tracking-wide text-muted">
                  {t('items', { count: changed.length })}
                </h2>
                <ol className="mt-1.5 flex flex-col divide-y rounded-xl border bg-surface">
                  {changed.map((c) => (
                    <li key={c.key} className="flex flex-col gap-1.5 p-3.5 text-sm">
                      <p className="font-bold">
                        <span className="mr-1.5 font-mono text-muted">{c.key}</span>
                        {c.question}
                        {c.change === 'added' || c.change === 'removed' ? (
                          <span
                            className={cn(
                              'ml-2 rounded-full px-2 py-0.5 text-[11px] font-black',
                              c.change === 'added'
                                ? 'bg-st-accepted/12 text-st-accepted'
                                : 'bg-st-rejected/10 text-st-rejected',
                            )}
                          >
                            {t(`change.${c.change}`)}
                          </span>
                        ) : null}
                      </p>
                      <p className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">
                          {judgment(c.before)}
                        </span>
                        <ArrowRight aria-label={t('to')} className="size-3.5 text-muted" />
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5',
                            c.after === 'noncompliant'
                              ? 'bg-st-rejected/10 text-st-rejected'
                              : c.after === 'compliant'
                                ? 'bg-st-accepted/12 text-st-accepted'
                                : 'bg-primary/10 text-primary',
                          )}
                        >
                          {judgment(c.after)}
                        </span>
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            {techChanges > 0 ? (
              <section aria-labelledby="cmp-compare-tech">
                <h2 id="cmp-compare-tech" className="text-xs font-bold tracking-wide text-muted">
                  {t('technologies')}
                </h2>
                <ul className="mt-1.5 flex flex-wrap gap-1.5 rounded-xl border bg-surface p-3.5 text-xs font-bold">
                  {diff.technologies.added.map((x) => (
                    <li key={`+${x}`} className="rounded-full bg-st-accepted/12 px-2.5 py-1 text-st-accepted">
                      <span className="sr-only">{t('change.added')} </span>+ {x}
                    </li>
                  ))}
                  {diff.technologies.removed.map((x) => (
                    <li
                      key={`-${x}`}
                      className="rounded-full bg-st-rejected/10 px-2.5 py-1 text-st-rejected line-through"
                    >
                      <span className="sr-only">{t('change.removed')} </span>− {x}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </main>
  )
}

/** 준수율 변화: 두 인용과 준수율·등급, 차이(%p) */
async function RateChange({ from, to }: { from: Side; to: Side }) {
  const t = await getTranslations('compliance.views.compare')
  const delta = from.score.rate !== null && to.score.rate !== null ? to.score.rate - from.score.rate : null
  const side = (s: Side, label: string) => (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[11px] font-bold tracking-wide text-muted">{label}</span>
      <span className="truncate font-mono text-xs font-bold">{s.citation}</span>
      <span className="flex items-center gap-2">
        <span className="text-3xl leading-none font-black tabular-nums">{formatRate(s.score.rate)}</span>
        <GradeBadge grade={s.score.grade} />
      </span>
      <span className="text-xs text-muted tabular-nums">
        {t('counts', {
          compliant: s.score.counts.compliant,
          noncompliant: s.score.counts.noncompliant,
          exception: s.score.counts.exception,
          na: s.score.counts.na,
        })}
      </span>
    </div>
  )
  return (
    <section
      aria-label={t('rateChange')}
      className="grid items-center gap-6 rounded-2xl border bg-background p-5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      {side(from, t('before'))}
      <span
        className={cn(
          'flex items-center gap-1.5 justify-self-center rounded-full px-3 py-1.5 text-sm font-black tabular-nums',
          delta === null || delta === 0
            ? 'bg-surface-2 text-muted'
            : delta > 0
              ? 'bg-st-accepted/12 text-st-accepted'
              : 'bg-st-rejected/10 text-st-rejected',
        )}
      >
        {delta !== null && delta < 0 ? (
          <TrendingDown aria-hidden className="size-4" />
        ) : (
          <TrendingUp aria-hidden className="size-4" />
        )}
        {delta === null ? '—' : t('delta', { value: `${delta > 0 ? '+' : ''}${(delta / 10).toFixed(1)}` })}
      </span>
      {side(to, t('after'))}
    </section>
  )
}
