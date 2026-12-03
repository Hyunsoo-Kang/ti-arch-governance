import { CalendarCheck } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { kstDay } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { Skeleton } from '@/shared/ui/skeleton'
import { loadComplianceDashboard, loadSunsets, loadWorkItems } from './load'
import { delayVar, STEP_MS } from './motion'
import { WidgetError } from './panel'
import { type DashboardScope, withDivision } from './scope'
import { daysUntil } from './work-buckets'

/** 축 범위: 지난 14일(넘긴 기한) ~ 앞으로 60일 */
const PAST = 14
const AHEAD = 60
const SPAN = PAST + AHEAD
const SHOWN = 5

const KINDS = ['work', 'action', 'exception', 'sunset'] as const
type Kind = (typeof KINDS)[number]
const KIND_FILL: Record<Kind, string> = {
  work: 'bg-primary',
  action: 'bg-st-rejected',
  exception: 'bg-st-needs',
  sunset: 'bg-st-deprecated',
}

interface Deadline {
  id: string
  kind: Kind
  days: number
  label: string
  code: string | null
  href: string
}

const KST_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
})

/**
 * 다가오는 기한: 내 할 일 기한, 시정 조치, 예외 만료, 기술 퇴출을 한 시간 축(레인 4줄)에 점으로 찍고
 * 가까운 것부터 목록으로 보인다. 축 그림은 요약 한 줄로 읽히고 목록이 본문이다.
 */
export async function DeadlineTimeline({ scope }: { scope: DashboardScope }) {
  const [t, items, cmp, sunsets] = await Promise.all([
    getTranslations('home.dashboard.deadlines'),
    loadWorkItems(scope.division),
    loadComplianceDashboard(scope.division),
    loadSunsets(scope.division),
  ])
  if (!items && !cmp && !sunsets) return <WidgetError message={t('error')} />

  const today = kstDay(scope.now)
  const all: Deadline[] = [
    ...(items ?? [])
      .filter((i) => i.dueAt)
      .map((i) => ({
        id: `w-${i.id}`,
        kind: 'work' as const,
        days: kstDay(new Date(i.dueAt ?? '').getTime()) - today,
        label: i.reason,
        code: i.source,
        href: i.link ?? '/',
      })),
    ...(cmp?.overdueActions ?? []).map((a) => ({
      id: `a-${a.assessmentCode}-${a.no}`,
      kind: 'action' as const,
      days: daysUntil(a.dueOn, scope.now),
      label: a.title ?? `#${a.no}`,
      code: a.assessmentCode,
      href: `/compliance/assessments/${a.assessmentCode}`,
    })),
    ...(cmp?.expiringExceptions ?? [])
      .filter((e) => e.expiresOn)
      .map((e) => ({
        id: `e-${e.assessmentCode}-${e.itemKey}`,
        kind: 'exception' as const,
        days: daysUntil(e.expiresOn ?? '', scope.now),
        label: e.reason ?? e.adr ?? e.itemKey,
        code: e.assessmentCode,
        href: `/compliance/assessments/${e.assessmentCode}`,
      })),
    ...(sunsets ?? []).map((s) => ({
      id: `s-${s.technology.id}-${s.versionLabel}`,
      kind: 'sunset' as const,
      days: daysUntil(s.sunsetOn ?? '', scope.now),
      label: `${s.technology.name} ${s.versionLabel}`.trim(),
      code: s.category,
      href: withDivision(routes.baselines.radar(), scope.division),
    })),
  ]
  const inWindow = all.filter((d) => d.days >= -PAST && d.days <= AHEAD).sort((a, b) => a.days - b.days)
  const late = inWindow.filter((d) => d.days < 0).length
  const x = (days: number) => ((Math.max(-PAST, Math.min(AHEAD, days)) + PAST) / SPAN) * 100
  const ticks = [-PAST, 0, 14, 28, 42, AHEAD]
  const dateOf = (days: number) => KST_DATE.format(new Date(scope.now + days * 86_400_000)).replace('-', '.')
  const when = (days: number) =>
    days < 0 ? t('late', { days: -days }) : days === 0 ? t('today') : t('dday', { days })

  // 창 안에 기한이 없으면 빈 축 대신 한 줄 요약 + 창 너머 가장 가까운 기한(있으면)
  if (inWindow.length === 0) {
    const beyond = all.filter((d) => d.days > AHEAD).sort((a, b) => a.days - b.days)
    const next = beyond[0]
    return (
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-3 rounded-lg bg-st-accepted/6 px-3 py-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-st-accepted/12 text-st-accepted">
            <CalendarCheck aria-hidden className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-xs font-black text-foreground">{t('empty')}</span>
            <span className="text-[11px] text-muted">
              {beyond.length > 0 ? t('beyond', { count: beyond.length }) : t('beyondNone')}
            </span>
          </span>
        </p>
        {next ? (
          <Link
            href={next.href}
            className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 hover:bg-surface-2"
          >
            <span className="shrink-0 text-[11px] font-bold text-muted">{t('next')}</span>
            <span className="w-[4.5rem] shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-center font-mono text-[11px] font-black text-muted tabular-nums">
              {when(next.days)}
            </span>
            <span aria-hidden className={cn('size-2 shrink-0 rounded-full', KIND_FILL[next.kind])} />
            <span className="sr-only">{t(`kinds.${next.kind}`)}</span>
            <span className="min-w-0 flex-1 truncate text-xs font-bold">{next.label}</span>
          </Link>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <figure
        role="img"
        aria-label={t('summary', { count: inWindow.length - late, late, ahead: AHEAD })}
        className="relative"
      >
        <div aria-hidden className="relative h-[4.5rem]">
          {/* 지난 구간 */}
          <span
            className="absolute inset-y-0 left-0 rounded-l-md bg-st-rejected/8"
            style={{ width: `${x(0)}%` }}
          />
          {KINDS.map((kind, lane) => (
            <span
              key={kind}
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: `${10 + lane * 16}px` }}
            />
          ))}
          {ticks.map((d) => (
            <span
              key={d}
              className={cn('absolute top-0 bottom-0 w-px', d === 0 ? 'bg-primary' : 'bg-border/70')}
              style={{ left: `${x(d)}%` }}
            />
          ))}
          {inWindow.map((d, i) => (
            <span
              key={d.id}
              className={cn(
                'm-dot-pop absolute size-2.5 rounded-full ring-2 ring-surface',
                KIND_FILL[d.kind],
              )}
              style={{
                left: `${x(d.days)}%`,
                top: `${10 + KINDS.indexOf(d.kind) * 16}px`,
                ...delayVar(300 + i * STEP_MS.dot),
              }}
            />
          ))}
        </div>
        <div aria-hidden className="relative mt-1 h-4 font-mono text-[10px] text-muted">
          {ticks.map((d) => (
            <span
              key={d}
              className={cn(
                'absolute -translate-x-1/2 whitespace-nowrap',
                d === -PAST && 'translate-x-0',
                d === AHEAD && '-translate-x-full',
                d === 0 && 'font-bold text-link',
              )}
              style={{ left: `${x(d)}%` }}
            >
              {d === 0 ? t('todayTick') : dateOf(d)}
            </span>
          ))}
        </div>
      </figure>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        {KINDS.map((kind) => (
          <li key={kind} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn('size-2 rounded-full', KIND_FILL[kind])} />
            {t(`kinds.${kind}`)}
            <span className="font-mono font-bold text-foreground tabular-nums">
              {inWindow.filter((d) => d.kind === kind).length}
            </span>
          </li>
        ))}
      </ul>

      <ol className="flex flex-col gap-0.5">
        {inWindow.slice(0, SHOWN).map((d) => (
          <li key={d.id}>
            <Link
              href={d.href}
              className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 hover:bg-surface-2"
            >
              <span
                className={cn(
                  'w-[4.5rem] shrink-0 rounded px-1.5 py-0.5 text-center font-mono text-[11px] font-black tabular-nums',
                  d.days < 0
                    ? 'bg-st-rejected/12 text-st-rejected'
                    : d.days <= 3
                      ? 'bg-st-needs/14 text-st-needs'
                      : 'bg-surface-2 text-muted',
                )}
              >
                {when(d.days)}
              </span>
              <span aria-hidden className={cn('size-2 shrink-0 rounded-full', KIND_FILL[d.kind])} />
              <span className="sr-only">{t(`kinds.${d.kind}`)}</span>
              <span className="min-w-0 flex-1 truncate text-xs font-bold">{d.label}</span>
              {d.code ? (
                <span className="hidden shrink-0 font-mono text-[11px] text-muted sm:inline">{d.code}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ol>
      {inWindow.length > SHOWN ? (
        <p className="-mt-2 px-1.5 text-[11px] text-muted">{t('more', { count: inWindow.length - SHOWN })}</p>
      ) : null}
    </div>
  )
}

export function DeadlineSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <Skeleton className="h-[4.5rem] w-full rounded-md opacity-60" />
      <Skeleton className="h-2.5 w-[200px] opacity-60" />
      <div className="flex flex-col gap-2">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex items-center gap-2.5">
            <Skeleton className="h-5 w-[4.5rem] rounded" />
            <Skeleton className={i % 2 ? 'h-3 w-[140px]' : 'h-3 w-[180px]'} />
          </span>
        ))}
      </div>
    </div>
  )
}
