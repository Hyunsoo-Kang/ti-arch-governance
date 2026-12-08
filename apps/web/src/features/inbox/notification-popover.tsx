'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import {
  AlarmClock,
  Archive,
  BadgeCheck,
  Bell,
  CalendarX2,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Flag,
  GitBranch,
  GitCompare,
  Lightbulb,
  ListChecks,
  MessageSquare,
  Moon,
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
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { formatRelative } from '@/shared/lib/datetime'
import { MorphPanel } from '@/shared/ui/motion/morph-panel'
import { WordRoll } from '@/shared/ui/motion/word-roll'
import { inboxKeys, inboxQueries } from './queries'
import { EmptyState } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'

type Note = Schemas['NotificationDto']

const POLL_MS = 30_000
const FOCUS_KEY = 'tig:focus-since'
const CARD = 64
const GAP = 8
const SHOWN = 5

const KINDS: Record<string, { icon: typeof Bell; tone: string }> = {
  role_request: { icon: UserPlus, tone: 'bg-violet-500/14 text-violet-500' },
  reviewer_cleanup_failed: { icon: ShieldAlert, tone: 'bg-st-rejected/14 text-st-rejected' },
  needs_review: { icon: RefreshCcw, tone: 'bg-amber-500/14 text-amber-500' },
  source_changed: { icon: GitCompare, tone: 'bg-amber-500/14 text-amber-500' },
  upstream_deprecated: { icon: Archive, tone: 'bg-slate-500/14 text-slate-500' },
  principle_review: { icon: ClipboardCheck, tone: 'bg-st-review/14 text-st-review' },
  principle_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/14 text-st-deprecated' },
  principle_rejected: { icon: XCircle, tone: 'bg-st-rejected/14 text-st-rejected' },
  principle_reviewer_needed: { icon: Users, tone: 'bg-st-needs/14 text-st-needs' },
  baseline_review: { icon: ClipboardCheck, tone: 'bg-st-review/14 text-st-review' },
  baseline_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/14 text-st-deprecated' },
  baseline_rejected: { icon: XCircle, tone: 'bg-st-rejected/14 text-st-rejected' },
  baseline_reviewer_needed: { icon: Users, tone: 'bg-st-needs/14 text-st-needs' },
  baseline_sunset_passed: { icon: RefreshCcw, tone: 'bg-st-needs/14 text-st-needs' },
  adr_review: { icon: ClipboardCheck, tone: 'bg-st-review/14 text-st-review' },
  adr_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/14 text-st-deprecated' },
  adr_rejected: { icon: XCircle, tone: 'bg-st-rejected/14 text-st-rejected' },
  adr_reviewer_needed: { icon: Users, tone: 'bg-st-needs/14 text-st-needs' },
  adr_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/14 text-st-accepted' },
  adr_superseded: { icon: GitBranch, tone: 'bg-st-superseded/14 text-st-superseded' },
  adr_proposal_waiting: { icon: Lightbulb, tone: 'bg-st-waiver/14 text-st-waiver' },
  baseline_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/14 text-st-accepted' },
  principle_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/14 text-st-accepted' },
  comment_added: { icon: MessageSquare, tone: 'bg-st-review/14 text-st-review' },
  rev_review: { icon: ClipboardCheck, tone: 'bg-st-review/14 text-st-review' },
  rev_stage_turn: { icon: Stamp, tone: 'bg-st-review/14 text-st-review' },
  rev_rejected: { icon: XCircle, tone: 'bg-st-rejected/14 text-st-rejected' },
  rev_reviewer_needed: { icon: Users, tone: 'bg-st-needs/14 text-st-needs' },
  rev_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/14 text-st-accepted' },
  rev_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/14 text-st-deprecated' },
  rev_finding_assigned: { icon: Flag, tone: 'bg-st-needs/14 text-st-needs' },
  rev_finding_resolved: { icon: Wrench, tone: 'bg-st-review/14 text-st-review' },
  rev_finding_reopened: { icon: RotateCcw, tone: 'bg-st-rejected/14 text-st-rejected' },
  rev_finding_due: { icon: AlarmClock, tone: 'bg-st-needs/14 text-st-needs' },
  rev_auto_passed: { icon: BadgeCheck, tone: 'bg-st-accepted/14 text-st-accepted' },
  rev_template_ground_changed: { icon: ListChecks, tone: 'bg-st-needs/14 text-st-needs' },
  cmp_review: { icon: ClipboardCheck, tone: 'bg-st-review/14 text-st-review' },
  cmp_stage_turn: { icon: Stamp, tone: 'bg-st-review/14 text-st-review' },
  cmp_rejected: { icon: XCircle, tone: 'bg-st-rejected/14 text-st-rejected' },
  cmp_approved: { icon: CheckCircle2, tone: 'bg-st-accepted/14 text-st-accepted' },
  cmp_reviewer_needed: { icon: Users, tone: 'bg-st-needs/14 text-st-needs' },
  cmp_deprecation_review: { icon: Archive, tone: 'bg-st-deprecated/14 text-st-deprecated' },
  cmp_assigned: { icon: ClipboardList, tone: 'bg-st-review/14 text-st-review' },
  cmp_self_submitted: { icon: Send, tone: 'bg-st-review/14 text-st-review' },
  cmp_self_returned: { icon: Undo2, tone: 'bg-st-rejected/14 text-st-rejected' },
  cmp_due: { icon: AlarmClock, tone: 'bg-st-needs/14 text-st-needs' },
  cmp_stale: { icon: CalendarX2, tone: 'bg-st-rejected/14 text-st-rejected' },
  cmp_action_assigned: { icon: Flag, tone: 'bg-st-needs/14 text-st-needs' },
  cmp_action_due: { icon: AlarmClock, tone: 'bg-st-needs/14 text-st-needs' },
  cmp_action_resolved: { icon: Wrench, tone: 'bg-st-review/14 text-st-review' },
  cmp_action_reopened: { icon: RotateCcw, tone: 'bg-st-rejected/14 text-st-rejected' },
  cmp_exception_expiring: { icon: ShieldAlert, tone: 'bg-st-needs/14 text-st-needs' },
  cmp_exception_expired: { icon: ShieldX, tone: 'bg-st-rejected/14 text-st-rejected' },
  cmp_template_ground_changed: { icon: ListChecks, tone: 'bg-st-needs/14 text-st-needs' },
}

function readFocus(): string | null {
  try {
    return window.localStorage.getItem(FOCUS_KEY)
  } catch {
    return null
  }
}

function writeFocus(since: string | null): void {
  try {
    if (since) window.localStorage.setItem(FOCUS_KEY, since)
    else window.localStorage.removeItem(FOCUS_KEY)
  } catch {
    // 저장소를 쓸 수 없어도 이번 화면에서는 집중 모드가 동작한다
  }
}

export function NotificationPopover({ over = false }: { over?: boolean }) {
  const t = useTranslations('inbox')
  const router = useRouter()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const bellRef = useRef<HTMLButtonElement>(null)
  const [focusSince, setFocusSince] = useState<string | null>(null)
  const [ringing, setRinging] = useState(false)
  const seen = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const lastUnread = useRef<number | null>(null)

  useEffect(() => setFocusSince(readFocus()), [])

  const query = useQuery({ ...inboxQueries.notifications(), refetchInterval: POLL_MS })
  const read = useMutation({
    mutationFn: (body: { ids?: string[]; all?: boolean }) =>
      unwrap(api.POST('/api/v1/inbox/notifications/read', { body })),
    onSuccess: () => client.invalidateQueries({ queryKey: inboxKeys.notifications() }),
  })

  const items = query.data?.items ?? []
  const unread = query.data?.unreadCount ?? 0
  const focused = focusSince !== null
  const held = focused ? items.filter((n) => !n.readAt && n.createdAt >= focusSince).length : 0

  useEffect(() => {
    if (!query.data) return
    const ids = query.data.items.map((n) => n.id)
    if (seen.current) {
      const arrived = ids.filter((id) => !seen.current?.has(id))
      if (arrived.length > 0) setFresh(new Set(arrived))
    }
    seen.current = new Set(ids)
    if (lastUnread.current !== null && unread > lastUnread.current && !focused) setRinging(true)
    lastUnread.current = unread
  }, [focused, query.data, unread])

  function toggleFocus() {
    const next = focused ? null : new Date().toISOString()
    writeFocus(next)
    setFocusSince(next)
    setFresh(new Set())
  }

  const shown = items.slice(0, SHOWN)
  // 비었을 때: 실패 안내(문구·다시 불러오기)는 '모두 읽음' 표시보다 키가 크다
  const listHeight = shown.length === 0 ? (query.isError ? 144 : 96) : shown.length * (CARD + GAP) - GAP

  return (
    <>
      <button
        ref={bellRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        aria-label={focused ? t('bellFocused') : unread > 0 ? t('bellUnread', { count: unread }) : t('bell')}
        onAnimationEnd={() => setRinging(false)}
        className={cn(
          'app-no-drag relative grid size-10 place-items-center rounded-full border transition-[color,background-color,opacity] focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          ringing && 'm-bell-ring',
          open && 'opacity-0',
          over
            ? 'border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20'
            : 'bg-surface text-muted hover:border-muted hover:text-foreground',
        )}
      >
        {focused ? (
          <Moon aria-hidden className="size-[18px] fill-current" />
        ) : (
          <Bell aria-hidden className="size-[18px]" />
        )}
        {!focused && unread > 0 ? (
          <span
            aria-hidden
            data-count={unread > 9 ? '9+' : unread}
            className="m-check-pop absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[10px] font-black text-white shadow-[0_2px_6px_rgb(220_38_38/0.45)] after:content-[attr(data-count)]"
          />
        ) : null}
      </button>
      <MorphPanel
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={bellRef}
        width={380}
        label={t('title')}
        radius={28}
      >
        <div className="p-3">
          <div className="flex items-center justify-between gap-3 px-2 pt-1 pb-3">
            <p className="text-sm font-black text-brand">{t('title')}</p>
            {!focused && unread > 0 ? (
              <button
                type="button"
                onClick={() => read.mutate({ all: true })}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-link hover:bg-primary/10"
              >
                <CheckCheck aria-hidden className="size-3.5" />
                {t('readAll')}
              </button>
            ) : null}
          </div>

          <div
            className="relative transition-[height] duration-500 ease-[cubic-bezier(0.34,1.2,0.64,1)]"
            style={{ height: focused ? 72 : listHeight }}
          >
            <p
              aria-hidden={!focused}
              className={cn(
                'absolute inset-x-0 top-4 text-center text-sm text-muted transition-all duration-500',
                focused ? 'translate-y-0 opacity-100 delay-200' : 'translate-y-2 opacity-0',
              )}
            >
              {t('silenced')}
              <span className="mt-0.5 block text-xs">{t('silencedHint')}</span>
            </p>
            {shown.length === 0 && !focused ? (
              query.isError ? (
                <QueryError query={query} compact />
              ) : (
                <EmptyState compact variant="done" className="pt-8" title={t('emptyNotifications')} />
              )
            ) : null}
            <ul aria-live="polite" aria-hidden={focused} inert={focused}>
              {shown.map((note, i) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  index={i}
                  focused={focused}
                  tuck={listHeight}
                  fresh={fresh.has(note.id)}
                  onOpen={() => {
                    if (!note.readAt) read.mutate({ ids: [note.id] })
                    setOpen(false)
                    router.push(note.link)
                  }}
                />
              ))}
            </ul>
          </div>

          <div className="relative z-10 mt-3 flex h-14 items-center gap-3 rounded-full bg-surface px-2">
            <span
              aria-hidden
              className={cn(
                'grid size-10 place-items-center rounded-full bg-surface-2 transition-colors',
                focused ? 'text-foreground' : 'text-muted',
              )}
            >
              <Moon className={cn('size-5 transition-all', focused && 'fill-current')} />
            </span>
            <span className="text-sm font-black text-foreground">{t('focus')}</span>
            {focused ? (
              <span className="m-check-pop grid h-6 min-w-6 place-items-center rounded-full bg-surface-2 px-2 text-xs font-bold text-muted">
                <WordRoll text={String(held)} />
                <span className="sr-only">{t('held', { count: held })}</span>
              </span>
            ) : null}
            <button
              type="button"
              role="switch"
              aria-checked={focused}
              aria-label={t('focus')}
              onClick={toggleFocus}
              className={cn(
                'relative ml-auto h-8 w-[52px] shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
                focused ? 'bg-st-accepted' : 'bg-border',
              )}
            >
              <span
                aria-hidden
                className="absolute top-[3px] left-[3px] size-[26px] rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(0.34,1.5,0.64,1)]"
                style={{ transform: `translateX(${focused ? 20 : 0}px)` }}
              />
            </button>
          </div>
        </div>
      </MorphPanel>
    </>
  )
}

function NoteCard({
  note,
  index,
  focused,
  tuck,
  fresh,
  onOpen,
}: {
  note: Note
  index: number
  focused: boolean
  tuck: number
  fresh: boolean
  onOpen: () => void
}) {
  const t = useTranslations('inbox')
  const tTime = useTranslations('common.time')
  const { icon: Icon, tone } = KINDS[note.kind] ?? { icon: Bell, tone: 'bg-primary/12 text-link' }
  const y = focused ? tuck + 12 : index * (CARD + GAP)
  return (
    <li
      className="absolute inset-x-0 top-0"
      style={{
        height: CARD,
        transform: `translateY(${y}px) scale(${focused ? 0.9 : 1})`,
        opacity: focused ? 0 : 1,
        transition: `transform 520ms cubic-bezier(0.34, 1.2, 0.64, 1) ${focused ? index * 45 : (4 - index) * 40}ms, opacity 320ms ease ${focused ? index * 45 + 120 : 0}ms`,
        zIndex: 10 - index,
      }}
    >
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex h-full w-full items-center gap-3 rounded-2xl bg-surface px-3 text-left transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          fresh && 'm-ping-in',
        )}
      >
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', tone)}>
          <Icon aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'line-clamp-2 text-sm leading-snug',
              note.readAt ? 'text-muted' : 'font-bold text-foreground',
            )}
          >
            {note.title}
            {note.readAt ? null : <span className="sr-only"> ({t('unread')})</span>}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 self-start pt-3">
          <span className="text-[11px] text-muted">{formatRelative(note.createdAt, tTime)}</span>
          {note.readAt ? null : <span aria-hidden className="size-2 rounded-full bg-primary" />}
        </span>
      </button>
    </li>
  )
}
