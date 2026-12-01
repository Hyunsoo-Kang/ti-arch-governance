'use client'

import { useQuery } from '@tanstack/react-query'
import {
  AlarmClock,
  Archive,
  BadgeCheck,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  CircleCheckBig,
  ClipboardCheck,
  ClipboardList,
  Flag,
  GitBranch,
  Lightbulb,
  ListChecks,
  RefreshCcw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldX,
  Stamp,
  Undo2,
  UserPlus,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'

const DIVISIONS = ['COMMON', 'FIN', 'AIR', 'LOG', 'MOB'] as const
type Division = (typeof DIVISIONS)[number]

const KINDS: Record<string, { icon: typeof RefreshCcw; tone: string }> = {
  needs_review: { icon: RefreshCcw, tone: 'bg-st-needs/12 text-st-needs' },
  role_request: { icon: UserPlus, tone: 'bg-violet-500/12 text-violet-500' },
  principle_review: { icon: ClipboardCheck, tone: 'bg-st-review/12 text-st-review' },
  principle_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/12 text-st-deprecated' },
  principle_rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  principle_reviewer_needed: { icon: Users, tone: 'bg-st-needs/12 text-st-needs' },
  baseline_review: { icon: ClipboardCheck, tone: 'bg-st-review/12 text-st-review' },
  baseline_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/12 text-st-deprecated' },
  baseline_rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  baseline_reviewer_needed: { icon: Users, tone: 'bg-st-needs/12 text-st-needs' },
  baseline_sunset_passed: { icon: RefreshCcw, tone: 'bg-st-needs/12 text-st-needs' },
  adr_review: { icon: ClipboardCheck, tone: 'bg-st-review/12 text-st-review' },
  adr_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/12 text-st-deprecated' },
  adr_rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  adr_reviewer_needed: { icon: Users, tone: 'bg-st-needs/12 text-st-needs' },
  adr_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  adr_superseded: { icon: GitBranch, tone: 'bg-st-superseded/12 text-st-superseded' },
  adr_proposal_waiting: { icon: Lightbulb, tone: 'bg-st-waiver/12 text-st-waiver' },
  rev_review: { icon: ClipboardCheck, tone: 'bg-st-review/12 text-st-review' },
  rev_stage_turn: { icon: Stamp, tone: 'bg-st-review/12 text-st-review' },
  rev_rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  rev_reviewer_needed: { icon: Users, tone: 'bg-st-needs/12 text-st-needs' },
  rev_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  rev_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/12 text-st-deprecated' },
  rev_finding_assigned: { icon: Flag, tone: 'bg-st-needs/12 text-st-needs' },
  rev_finding_resolved: { icon: Wrench, tone: 'bg-st-review/12 text-st-review' },
  rev_finding_reopened: { icon: RotateCcw, tone: 'bg-st-rejected/12 text-st-rejected' },
  rev_finding_due: { icon: AlarmClock, tone: 'bg-st-needs/12 text-st-needs' },
  rev_auto_passed: { icon: BadgeCheck, tone: 'bg-st-accepted/12 text-st-accepted' },
  rev_template_ground_changed: { icon: ListChecks, tone: 'bg-st-needs/12 text-st-needs' },
  cmp_review: { icon: ClipboardCheck, tone: 'bg-st-review/12 text-st-review' },
  cmp_stage_turn: { icon: Stamp, tone: 'bg-st-review/12 text-st-review' },
  cmp_rejected: { icon: XCircle, tone: 'bg-st-rejected/12 text-st-rejected' },
  cmp_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/12 text-st-accepted' },
  cmp_reviewer_needed: { icon: Users, tone: 'bg-st-needs/12 text-st-needs' },
  cmp_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/12 text-st-deprecated' },
  cmp_assigned: { icon: ClipboardList, tone: 'bg-st-review/12 text-st-review' },
  cmp_self_submitted: { icon: Send, tone: 'bg-st-review/12 text-st-review' },
  cmp_self_returned: { icon: Undo2, tone: 'bg-st-rejected/12 text-st-rejected' },
  cmp_due: { icon: AlarmClock, tone: 'bg-st-needs/12 text-st-needs' },
  cmp_stale: { icon: CalendarX2, tone: 'bg-st-rejected/12 text-st-rejected' },
  cmp_action_assigned: { icon: Flag, tone: 'bg-st-needs/12 text-st-needs' },
  cmp_action_due: { icon: AlarmClock, tone: 'bg-st-needs/12 text-st-needs' },
  cmp_action_resolved: { icon: Wrench, tone: 'bg-st-review/12 text-st-review' },
  cmp_action_reopened: { icon: RotateCcw, tone: 'bg-st-rejected/12 text-st-rejected' },
  cmp_exception_expiring: { icon: ShieldAlert, tone: 'bg-st-needs/12 text-st-needs' },
  cmp_exception_expired: { icon: ShieldX, tone: 'bg-st-rejected/12 text-st-rejected' },
  cmp_template_ground_changed: { icon: ListChecks, tone: 'bg-st-needs/12 text-st-needs' },
}

export function WorkItemList() {
  const t = useTranslations('inbox')
  const params = useSearchParams()
  const raw = params.get('division')
  const division = DIVISIONS.includes(raw as Division) ? (raw as Division) : undefined
  const query = useQuery({
    queryKey: ['work-items', division],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/inbox/work-items', {
          params: { query: { limit: 20, ...(division ? { divisionCode: division } : {}) } },
        }),
      ),
  })
  const items = query.data?.items

  if (!items)
    return (
      <ul aria-busy className="grid gap-2">
        <LoadingStatus />
        {[0, 1, 2].map((i) => (
          <li key={i} aria-hidden className="flex items-center gap-3 rounded-2xl border bg-background p-3">
            <Skeleton className="size-9 shrink-0 rounded-xl" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-2.5 w-[64px] opacity-60" />
              <Skeleton className={i % 2 ? 'h-3 w-[150px]' : 'h-3 w-[200px]'} />
            </span>
          </li>
        ))}
      </ul>
    )

  if (items.length === 0)
    return (
      <div className="flex items-center gap-4 rounded-2xl border border-dashed px-5 py-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-st-accepted/12 text-st-accepted">
          <CircleCheckBig aria-hidden className="size-5" />
        </span>
        <div>
          <p className="text-sm font-black text-foreground">{t('emptyWork')}</p>
          <p className="mt-0.5 text-xs text-muted">{t('emptyWorkHint')}</p>
        </div>
      </div>
    )

  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
      {items.map((item) => {
        const { icon: Icon, tone } = KINDS[item.kind] ?? {
          icon: CalendarClock,
          tone: cn('bg-surface-2 text-muted'),
        }
        const body = (
          <>
            <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}>
              <Icon aria-hidden className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-2 text-xs text-muted">
                <span className="shrink-0 font-bold">
                  {t.has(`kinds.${item.kind}`) ? t(`kinds.${item.kind}`) : item.kind}
                </span>
                {item.source ? (
                  <span className="truncate rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] font-bold text-foreground">
                    {item.source}
                  </span>
                ) : null}
                <span className="ml-auto shrink-0 font-mono text-[11px]">
                  {item.dueAt ? (
                    <span className="font-bold text-st-needs">
                      {t('due', { date: formatKstDate(item.dueAt) })}
                    </span>
                  ) : (
                    formatKstDate(item.createdAt)
                  )}
                </span>
              </span>
              <span className="mt-1 block truncate text-sm font-bold text-foreground">{item.reason}</span>
            </span>
          </>
        )
        const className = cn(
          'group flex items-center gap-3 rounded-2xl border bg-background p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-card',
        )
        return (
          <li key={item.id}>
            {item.link ? (
              <Link href={item.link} className={className}>
                {body}
              </Link>
            ) : (
              <div className={className}>{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
