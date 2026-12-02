import { getTranslations } from 'next-intl/server'
import { Sparkles } from 'lucide-react'
import { aiEnabled } from './advisor/ai-status'
import { AlarmClock, ArrowRight, CheckCircle2, ClipboardList, History, Stamp, Wrench } from 'lucide-react'
import type { Route } from 'next'
import Link from 'next/link'
import { cache, type ReactNode, Suspense } from 'react'
import { WorkItemList } from '@/features/inbox/work-item-list'
import { FlapText } from '@/shared/ui/flap'
import { WordReveal } from '@/shared/ui/motion/word-reveal'
import { formatRelative } from '@/shared/lib/datetime'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui/skeleton'
import { getMe } from './me'

/** 리뷰 할 일 종류(005): 결재 차례와 지적사항 조치 */
const TURN_KINDS: readonly string[] = ['rev_review', 'rev_stage_turn', 'rev_reviewer_needed']
const FINDING_KINDS: readonly string[] = ['rev_finding_due', 'rev_finding_assigned', 'rev_finding_reopened']
/** 컴플라이언스 할 일 종류(006): 내 자가 점검, 내 판정·결재 차례, 시정 조치 */
const CMP_SELF_KINDS: readonly string[] = ['cmp_assigned', 'cmp_self_returned', 'cmp_due']
const CMP_TURN_KINDS: readonly string[] = [
  'cmp_self_submitted',
  'cmp_review',
  'cmp_stage_turn',
  'cmp_reviewer_needed',
]
const CMP_ACTION_KINDS: readonly string[] = ['cmp_action_due', 'cmp_action_assigned', 'cmp_action_reopened']
/** 이 날수 안에 기한이 오면 "임박" */
const DUE_WINDOW_DAYS = 7
const DAY_MS = 86_400_000
const SHOWN = 3
const LANES = {
  turn: { id: 'review-desk-turn', tone: 'bg-st-review/12 text-st-review' },
  due: { id: 'review-desk-due', tone: 'bg-st-needs/14 text-st-needs' },
} as const
const CMP_LANES = {
  self: { id: 'cmp-desk-self', tone: 'bg-primary/10 text-primary' },
  turn: { id: 'cmp-desk-turn', tone: 'bg-st-review/12 text-st-review' },
  action: { id: 'cmp-desk-action', tone: 'bg-st-needs/14 text-st-needs' },
} as const

const AREAS: readonly { code: string; key: string; href?: string }[] = [
  { code: 'PRN', key: 'principles', href: '/principles' },
  { code: 'BSL', key: 'baseline', href: '/baselines' },
  { code: 'ADR', key: 'adr', href: '/adrs' },
  { code: 'REV', key: 'review', href: '/reviews' },
  { code: 'CMP', key: 'compliance', href: '/compliance' },
]

export default async function HomePage() {
  const [me, t, ai] = await Promise.all([getMe(), getTranslations(), aiEnabled()])

  return (
    <>
      <section data-page-hero className="relative isolate -mt-16 overflow-hidden text-white">
        <img
          src="/images/kv-sky.jpg"
          alt=""
          className="m-hero-in absolute inset-0 -z-20 size-full object-cover object-[72%_42%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-r from-navy/75 via-navy/25 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-36 bg-gradient-to-b from-navy/60 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-background"
        />
        <div className="mx-auto max-w-6xl px-4 pt-32 pb-36 sm:px-6 lg:pt-40 lg:pb-44">
          <p className="m-wipe-right text-xs font-bold tracking-[0.3em] text-cyan">{t('landing.eyebrow')}</p>
          <h1 className="mt-3 text-3xl leading-tight font-black drop-shadow-sm lg:text-5xl">
            <WordReveal text={t('home.welcome', { name: me.name })} delay={300} />
          </h1>
          <p className="mt-4 text-sm text-white/85 lg:text-base">
            {[me.team.orgUnit.name, me.team.name, me.jobTitle].filter(Boolean).join(' · ')}
          </p>
          {ai ? (
            <Link
              href="/advisor/new"
              className="m-wipe-right mt-8 inline-flex h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-cyan focus-visible:outline-none"
            >
              <Sparkles aria-hidden className="size-4 text-cyan" />
              {t('home.askAi')}
            </Link>
          ) : null}
        </div>
      </section>

      <main className="relative mx-auto -mt-24 grid max-w-6xl gap-8 px-4 pb-12 sm:px-6 lg:-mt-28">
        {me.unassigned ? (
          <div role="status" className="rounded-2xl bg-sky px-6 py-5">
            <p className="text-sm font-black text-brand">{t('home.noRoles')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('home.unassigned')}</p>
          </div>
        ) : null}

        <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <section
            aria-labelledby="board-title"
            className="overflow-hidden rounded-2xl bg-navy text-white shadow-card"
          >
            <div className="flex items-baseline gap-3 border-b border-white/10 px-6 py-5">
              <h2 id="board-title" className="text-xl font-black">
                {t('landing.boardTitle')}
              </h2>
              <span className="font-mono text-[11px] tracking-[0.35em] text-cyan">DEPARTURES</span>
            </div>
            <ul className="divide-y divide-white/10">
              {AREAS.map((area, i) => (
                <li key={area.code} className="relative flex items-center gap-5 px-6 py-4">
                  <FlapText text={area.code} delay={700 + i * 160} />
                  {area.href ? (
                    <Link
                      href={area.href}
                      className="flex-1 text-[15px] font-bold text-[#E3EFFD] after:absolute after:inset-0 hover:text-white focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-cyan"
                    >
                      {t(`landing.areas.${area.key}`)}
                    </Link>
                  ) : (
                    <span className="flex-1 text-[15px] font-bold text-[#E3EFFD]">
                      {t(`landing.areas.${area.key}`)}
                    </span>
                  )}
                  <FlapText
                    text={area.href ? 'OPEN' : 'TBA'}
                    tone={area.href ? undefined : 'dim'}
                    size="sm"
                    delay={900 + i * 160}
                  />
                </li>
              ))}
            </ul>
          </section>
          {/* 안내판과 같은 높이: 할 일이 많으면 상자 안에서 스크롤, 적거나 없어도 크기가 그대로다 */}
          <section
            aria-labelledby="work-title"
            className="relative flex min-h-[22rem] flex-col rounded-2xl border bg-surface/90 shadow-card backdrop-blur lg:min-h-0"
          >
            <h2 id="work-title" className="px-5 pt-5 pb-3 text-base font-black text-brand">
              {t('inbox.myWork')}
            </h2>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 lg:absolute lg:inset-x-0 lg:top-14 lg:bottom-0">
              <Suspense fallback={<WorkSkeleton />}>
                <WorkItemList />
              </Suspense>
            </div>
          </section>
        </div>

        {me.unassigned ? null : (
          <Suspense fallback={null}>
            <ReviewDesk />
          </Suspense>
        )}

        {me.unassigned ? null : (
          <Suspense fallback={null}>
            <ComplianceDesk />
          </Suspense>
        )}

        <section aria-labelledby="decisions-title" className="rounded-2xl border bg-surface p-5 shadow-card">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 id="decisions-title" className="text-base font-black text-brand">
              {t('home.decisions.title')}
            </h2>
            <span className="ml-auto flex gap-2">
              <Link
                href="/adrs/timeline"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-xs font-bold text-link hover:border-primary"
              >
                <History aria-hidden className="size-3.5" />
                {t('home.decisions.timeline')}
              </Link>
              <Link
                href="/adrs"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-xs font-bold text-link hover:border-primary"
              >
                {t('home.decisions.all')}
                <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            </span>
          </div>
          <Suspense fallback={<DecisionsSkeleton />}>
            <RecentDecisions />
          </Suspense>
        </section>
      </main>
    </>
  )
}

type WorkItem = {
  id: string
  kind: string
  reason: string
  source: string | null
  link: string | null
  dueAt: string | null
}

/** 할 일 한 번만 불러 리뷰·컴플라이언스 데스크가 함께 쓴다(요청 안에서 캐시) */
const loadWorkItems = cache(async (): Promise<WorkItem[]> => {
  const api = await serverApi()
  const { data } = await api.GET('/api/v1/inbox/work-items', { params: { query: { limit: 100 } } })
  return data?.items ?? []
})

/** 같은 대상의 배정·임박 할 일이 겹치면 하나만(링크 기준) */
function uniqueByLink(list: WorkItem[]): WorkItem[] {
  const seen = new Set<string>()
  return list.filter((i) => {
    const key = i.link ?? i.id
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * 리뷰 데스크(005 T070): 내 결재 차례와 기한 임박 지적사항을 할 일에서 골라 보인다.
 * 둘 다 비면 그리지 않는다(리뷰와 무관한 사용자에게 빈 상자를 보이지 않음).
 */
async function ReviewDesk() {
  const [t, items] = await Promise.all([getTranslations('home.reviews'), loadWorkItems()])
  // 서버 컴포넌트는 요청마다 한 번 그린다 — 기한 계산의 기준 시각
  const now = Date.now()
  const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - now) / DAY_MS)
  const turns = items.filter((i) => TURN_KINDS.includes(i.kind))
  const dues = uniqueByLink(
    items
      .filter((i) => FINDING_KINDS.includes(i.kind) && i.dueAt && daysLeft(i.dueAt) <= DUE_WINDOW_DAYS)
      .sort((a, b) => (a.dueAt ?? '').localeCompare(b.dueAt ?? '')),
  )
  if (turns.length === 0 && dues.length === 0) return null
  const more = (count: number) => t('more', { count })

  return (
    <Desk id="review-desk-title" title={t('title')} all={t('all')} href="/reviews" tone="text-st-review/50">
      <div className="grid gap-6 md:grid-cols-2 md:divide-x md:[&>*+*]:pl-6">
        <DeskLane
          id={LANES.turn.id}
          title={t('turn')}
          icon={<Stamp aria-hidden className="relative size-5" />}
          tone={LANES.turn.tone}
          list={turns}
          empty={t('turnEmpty')}
          more={more}
          fallback="/reviews"
        />
        <DeskLane
          id={LANES.due.id}
          title={t('due')}
          icon={<AlarmClock aria-hidden className="relative size-5" />}
          tone={LANES.due.tone}
          list={dues}
          empty={t('dueEmpty')}
          more={more}
          fallback="/reviews"
          badge={(item) => <DueBadge days={daysLeft(item.dueAt ?? '')} />}
        />
      </div>
    </Desk>
  )
}

/**
 * 컴플라이언스 데스크(006 T086): 내 자가 점검, 내 판정·결재 차례, 기한 임박 시정 조치.
 * 셋 다 비면 그리지 않는다.
 */
async function ComplianceDesk() {
  const [t, items] = await Promise.all([getTranslations('home.compliance'), loadWorkItems()])
  const now = Date.now()
  const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - now) / DAY_MS)
  const byDue = (a: WorkItem, b: WorkItem) => (a.dueAt ?? '9999').localeCompare(b.dueAt ?? '9999')
  const selfChecks = uniqueByLink(items.filter((i) => CMP_SELF_KINDS.includes(i.kind)).sort(byDue))
  const turns = uniqueByLink(items.filter((i) => CMP_TURN_KINDS.includes(i.kind)))
  const actions = uniqueByLink(
    items
      .filter((i) => CMP_ACTION_KINDS.includes(i.kind) && i.dueAt && daysLeft(i.dueAt) <= DUE_WINDOW_DAYS)
      .sort(byDue),
  )
  if (selfChecks.length + turns.length + actions.length === 0) return null
  const more = (count: number) => t('more', { count })
  const due = (item: WorkItem) => (item.dueAt ? <DueBadge days={daysLeft(item.dueAt)} /> : null)

  return (
    <Desk id="cmp-desk-title" title={t('title')} all={t('all')} href="/compliance" tone="text-primary/40">
      <div className="grid gap-6 md:grid-cols-3 md:divide-x md:[&>*+*]:pl-6">
        <DeskLane
          id={CMP_LANES.self.id}
          title={t('self')}
          icon={<ClipboardList aria-hidden className="relative size-5" />}
          tone={CMP_LANES.self.tone}
          list={selfChecks}
          empty={t('selfEmpty')}
          more={more}
          fallback="/compliance/assessments"
          badge={due}
        />
        <DeskLane
          id={CMP_LANES.turn.id}
          title={t('turn')}
          icon={<Stamp aria-hidden className="relative size-5" />}
          tone={CMP_LANES.turn.tone}
          list={turns}
          empty={t('turnEmpty')}
          more={more}
          fallback="/compliance/assessments"
        />
        <DeskLane
          id={CMP_LANES.action.id}
          title={t('actions')}
          icon={<Wrench aria-hidden className="relative size-5" />}
          tone={CMP_LANES.action.tone}
          list={actions}
          empty={t('actionsEmpty')}
          more={more}
          fallback="/compliance/assessments?openActions=true"
          badge={due}
        />
      </div>
    </Desk>
  )
}

function Desk({
  id,
  title,
  all,
  href,
  tone,
  children,
}: {
  id: string
  title: string
  all: string
  href: string
  tone: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className="relative overflow-hidden rounded-2xl border bg-surface p-5 shadow-card"
    >
      <span aria-hidden className={cn('m-dash-flow absolute inset-x-0 top-0 h-1', tone)} />
      <div className="mb-4 flex items-center gap-3">
        <h2 id={id} className="text-base font-black text-brand">
          {title}
        </h2>
        <Link
          href={href}
          className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-xs font-bold text-link hover:border-primary"
        >
          {all}
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
      {children}
    </section>
  )
}

async function DueBadge({ days }: { days: number }) {
  const t = await getTranslations('home.reviews')
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums',
        days < 0 ? 'bg-st-rejected/12 text-st-rejected' : 'bg-st-needs/14 text-st-needs',
      )}
    >
      {days < 0 ? t('overdue') : days === 0 ? t('today') : t('dday', { days })}
    </span>
  )
}

/** 데스크 한 칸: 아이콘(할 일이 있으면 맥박), 제목, 건수, 앞의 몇 건 */
function DeskLane({
  id,
  title,
  icon,
  tone,
  list,
  empty,
  more,
  fallback,
  badge,
}: {
  id: string
  title: string
  icon: ReactNode
  tone: string
  list: WorkItem[]
  empty: string
  more: (count: number) => string
  fallback: string
  badge?: (item: WorkItem) => ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className={cn('relative grid size-11 shrink-0 place-items-center rounded-2xl', tone)}>
          {list.length > 0 ? (
            <span
              aria-hidden
              className="absolute inset-0 rounded-2xl bg-current opacity-20 motion-safe:animate-ping"
            />
          ) : null}
          {icon}
        </span>
        <h3 id={id} className="text-sm font-black text-brand">
          {title}
        </h3>
        <span className="m-value-roll ml-auto text-2xl leading-none font-black text-brand tabular-nums">
          {list.length}
        </span>
      </div>
      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed px-4 py-3 text-xs text-muted">{empty}</p>
      ) : (
        <ul aria-labelledby={id} className="flex flex-col gap-1.5">
          {list.slice(0, SHOWN).map((item, i) => (
            <li key={item.id} className="m-wipe-right" style={{ animationDelay: `${200 + i * 90}ms` }}>
              <Link
                href={(item.link ?? fallback) as Route}
                className="group flex items-center gap-2.5 rounded-xl border bg-background px-3 py-2 transition-colors hover:border-primary"
              >
                {item.source ? (
                  <span className="shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                    {item.source}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{item.reason}</span>
                {badge?.(item)}
                <ArrowRight
                  aria-hidden
                  className="size-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
          {list.length > SHOWN ? (
            <li className="px-1 text-xs text-muted">{more(list.length - SHOWN)}</li>
          ) : null}
        </ul>
      )}
    </div>
  )
}

/** 최근 승인된 결정(004 T065). 인사말·할 일이 먼저 뜨도록 따로 흘려보낸다 */
async function RecentDecisions() {
  const [t, api] = await Promise.all([getTranslations(), serverApi()])
  const { data } = await api.GET('/api/v1/adrs', { params: { query: { status: 'approved', limit: 5 } } })
  const decisions = data?.items ?? []
  if (decisions.length === 0)
    return (
      <p className="rounded-xl border border-dashed bg-background px-4 py-6 text-center text-sm text-muted">
        {t('home.decisions.empty')}
      </p>
    )
  return (
    <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
      {decisions.map((adr) => (
        <li key={adr.code}>
          <Link
            href={`/adrs/${adr.code}`}
            className="flex h-full flex-col gap-1.5 rounded-xl border bg-background p-4 transition-colors hover:border-primary"
          >
            <span className="flex items-center gap-2 text-xs">
              <CheckCircle2 aria-hidden className="size-3.5 text-st-accepted" />
              <span className="font-mono font-bold text-muted">{adr.code}</span>
              <span className="ml-auto text-muted">{formatRelative(adr.updatedAt)}</span>
            </span>
            <span className="line-clamp-2 text-sm font-bold">{adr.title}</span>
            {adr.decision ? (
              <span className="truncate text-xs text-muted">
                {t('home.decisions.chosen', { name: adr.decision })}
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function DecisionsSkeleton() {
  return (
    <ul aria-hidden className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex flex-col gap-2 rounded-xl border bg-background p-4">
          <Skeleton className="h-3 w-[96px]" />
          <Skeleton className={i % 2 ? 'h-3.5 w-[180px]' : 'h-3.5 w-[220px]'} />
          <Skeleton className="h-2.5 w-[120px] opacity-60" />
        </li>
      ))}
    </ul>
  )
}

function WorkSkeleton() {
  return (
    <ul aria-hidden className="grid gap-2">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-center gap-3 rounded-2xl border bg-background p-3">
          <Skeleton className="size-9 shrink-0 rounded-xl" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-2.5 w-[64px] opacity-60" />
            <Skeleton className={i % 2 ? 'h-3 w-[150px]' : 'h-3 w-[200px]'} />
          </span>
        </li>
      ))}
    </ul>
  )
}
