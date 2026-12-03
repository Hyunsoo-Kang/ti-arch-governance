'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, CalendarClock, ChevronDown, Pencil } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatRelative } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Citation } from '@/shared/ui/citation'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SeverityBadge } from '../review-badges'
import { FindingActionDialog } from './finding-action-dialog'
import type { FindingAction } from './finding-rules'

type Finding = Schemas['FindingDto']

const EVENT_DOT: Record<string, string> = {
  created: 'bg-link',
  resolved: 'bg-st-review',
  closed: 'bg-st-accepted',
  accepted: 'bg-st-waiver',
  reopened: 'bg-st-rejected',
}

export function FindingRow({
  code,
  finding: f,
  focused,
  items,
  actions,
  editable,
  onEdit,
  onSaved,
}: {
  code: string
  finding: Finding
  focused: boolean
  items: Schemas['ChecklistItemDto'][]
  actions: FindingAction[]
  editable: boolean
  onEdit: () => void
  onSaved: (f: Finding) => void
}) {
  const t = useTranslations('reviews.findings')
  const tst = useTranslations('reviews.findingStatus')
  const [expanded, setExpanded] = useState(focused)
  const done = f.status === 'closed' || f.status === 'accepted'
  const question = (no: number) => items.find((i) => i.no === no)?.question ?? ''
  return (
    <li
      id={`finding-${f.no}`}
      className={cn(
        'overflow-hidden rounded-xl border transition-shadow',
        f.severity === 'high' && !done ? 'border-st-rejected/30 bg-st-rejected/[0.03]' : 'bg-background',
        focused && 'ring-2 ring-primary/60',
        done && 'opacity-70',
      )}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5 py-3 pr-3 pl-4">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-start gap-2 text-left"
        >
          <ChevronDown
            aria-hidden
            className={cn('mt-0.5 size-4 shrink-0 text-muted transition-transform', expanded && 'rotate-180')}
          />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-brand">{`F-${f.no}`}</span>
              <SeverityBadge severity={f.severity} />
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted">
                <span
                  aria-hidden
                  className={cn('size-2 rounded-full', done ? 'bg-st-accepted' : 'bg-muted/40')}
                />
                {tst(f.status)}
              </span>
            </span>
            <span className={cn('mt-1 block text-sm font-bold', done && 'line-through decoration-muted/50')}>
              {f.title}
            </span>
          </span>
        </button>
        <span className="flex flex-col items-end gap-1 text-xs">
          <span className="font-bold">{f.assignee.name}</span>
          {f.dueOn ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 tabular-nums',
                f.overdue && !done ? 'font-black text-st-rejected' : 'text-muted',
              )}
            >
              {f.overdue && !done ? (
                <AlertTriangle aria-hidden className="size-3.5 motion-safe:animate-pulse" />
              ) : (
                <CalendarClock aria-hidden className="size-3.5" />
              )}
              {f.overdue && !done ? t('overdue') : t('due', { date: formatKstDate(f.dueOn) })}
            </span>
          ) : null}
        </span>
      </div>

      {expanded ? (
        <div className="flex flex-col gap-3 border-t px-4 py-3">
          {f.body ? <Markdown className="text-sm" source={f.body} /> : null}
          {f.grounds.length > 0 || f.checklistItemNos.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {f.grounds.map((g) => (
                <Citation key={g.label} citation={g.label} />
              ))}
              {f.checklistItemNos.map((no) => (
                <span
                  key={no}
                  title={question(no)}
                  className="rounded-full bg-surface-2 px-2 py-0.5 font-bold"
                >
                  #{no}
                </span>
              ))}
            </div>
          ) : null}
          <div>
            <h4 className="mb-2 text-xs font-black text-muted">{t('events')}</h4>
            <ol className="relative flex flex-col gap-2 pl-4">
              <span aria-hidden className="absolute top-1 bottom-1 left-[3px] w-px bg-surface-2" />
              <TimelineItem
                dot={EVENT_DOT['created'] ?? 'bg-link'}
                label={t('event.created')}
                actor={f.createdBy.name}
                at={f.createdAt}
                note={null}
              />
              {f.events.map((e, i) => (
                <TimelineItem
                  key={`${e.at}:${i}`}
                  dot={EVENT_DOT[e.kind] ?? 'bg-muted/50'}
                  label={t.has(`event.${e.kind}`) ? t(`event.${e.kind}` as 'event.created') : e.kind}
                  actor={e.actor.name}
                  at={e.at}
                  note={e.note}
                  evidence={e.evidence}
                />
              ))}
            </ol>
          </div>
        </div>
      ) : null}

      {actions.length > 0 || editable ? (
        <div className="flex flex-wrap gap-2 border-t bg-surface/60 px-4 py-2">
          {actions.map((action) => (
            <FindingActionDialog
              key={action}
              code={code}
              finding={f}
              action={action}
              onDone={onSaved}
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant={action === 'resolve' || action === 'close' ? 'primary' : 'outline'}
                  className="h-7 rounded-full text-xs"
                >
                  {t(`actions.${action}`)}
                </Button>
              }
            />
          ))}
          {editable ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="ml-auto h-7 rounded-full text-xs"
              onClick={onEdit}
            >
              <Pencil aria-hidden className="size-3.5" />
              {t('edit')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

function TimelineItem({
  dot,
  label,
  actor,
  at,
  note,
  evidence = [],
}: {
  dot: string
  label: string
  actor: string
  at: string
  note: string | null
  evidence?: { name: string; url: string }[]
}) {
  return (
    <li className="relative text-xs">
      <span aria-hidden className={cn('absolute top-1 -left-4 size-[7px] rounded-full', dot)} />
      <span className="font-bold">{label}</span>
      <span className="text-muted">
        {' · '}
        {actor} ·{' '}
        <time dateTime={at} title={formatKstDate(at)}>
          {formatRelative(at)}
        </time>
      </span>
      {note ? <p className="mt-0.5 whitespace-pre-wrap text-foreground/80">{note}</p> : null}
      {evidence.length > 0 ? (
        <span className="mt-0.5 flex flex-wrap gap-2">
          {evidence.map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-link underline-offset-2 hover:underline"
            >
              {l.name || l.url}
            </a>
          ))}
        </span>
      ) : null}
    </li>
  )
}
