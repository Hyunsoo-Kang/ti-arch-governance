'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, BadgeCheck, CalendarClock, ChevronDown, Pencil, Plus } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatRelative } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SkeletonList } from '@/shared/ui/skeleton'
import { type ActionItemOption, ActionFormDialog } from './action-form'
import { type ActionMove, ActionTransitionDialog } from './action-transition-dialog'
import { CopyCitationButton, actionCitation } from './citation-copy'

type Action = Schemas['ActionDto']
type Status = Action['status']

const STATUSES: readonly Status[] = ['open', 'resolved', 'closed']
/** 진행 띠 순서: 종결 → 조치함 → 열림 */
const BAND_ORDER: readonly Status[] = ['closed', 'resolved', 'open']
const BAND: Record<Status, string> = {
  closed: 'bg-st-accepted',
  resolved: 'bg-st-review',
  open: 'bg-muted/35',
}
const STATUS_TONE: Record<Status, string> = {
  open: 'text-st-draft',
  resolved: 'text-st-review',
  closed: 'text-st-accepted',
}
const EVENT_DOT: Record<string, string> = {
  created: 'bg-link',
  updated: 'bg-muted/60',
  reassigned: 'bg-muted/60',
  resolved: 'bg-st-review',
  closed: 'bg-st-accepted',
  reopened: 'bg-st-rejected',
}

export const actionsKey = (code: string) => ['cmp-actions', code] as const

/**
 * 시정 조치 패널(006 FR-034~FR-036): 상세 맨 아래. 진행 띠(종결·조치함·열림)와 "시정 완료" 표시,
 * 상태별 목록(A-n·상태·담당자·기한·이력). 동작 단추는 서버 규칙과 같은 사람에게만 보인다:
 * 조치함은 조치 담당자, 종결·다시 열기는 평가 담당·결재자, 고치기는 열린 조치의 만든 사람·평가 담당.
 * `?action=n`으로 들어오면 그 조치로 스크롤해 펼치고 강조한다.
 */
export function ActionsPanel({
  code,
  systemId,
  versionNo,
  meId,
  assessorId,
  reviewerIds,
  canAdd,
  items,
  questions,
  initialDone,
}: {
  code: string
  systemId: string
  /** 인용 대체용 버전 번호(서버 인용이 없을 때) */
  versionNo: number
  meId: string
  assessorId: string
  reviewerIds: string[]
  canAdd: boolean
  /** 관련 항목 후보(미준수 판정 항목) */
  items: ActionItemOption[]
  /** 항목 키 → 질문(관련 항목 표시용) */
  questions: Record<string, string>
  initialDone: boolean
}) {
  const t = useTranslations('compliance.actions')
  const problem = useProblemMessage()
  const router = useRouter()
  const queryClient = useQueryClient()
  const focus = Number(useSearchParams().get('action'))
  const [form, setForm] = useState<{ action: Action | null } | null>(null)
  const list = useQuery({
    queryKey: actionsKey(code),
    queryFn: () =>
      unwrap(api.GET('/api/v1/compliance/assessments/{code}/actions', { params: { path: { code } } })),
  })
  const actions = list.data ?? []
  const count = (s: Status) => actions.filter((a) => a.status === s).length
  const total = actions.length
  const done = list.data ? total > 0 && count('closed') === total : initialDone
  const overseer = meId === assessorId || reviewerIds.includes(meId)

  useEffect(() => {
    if (!focus || !list.data) return
    document.getElementById(`action-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focus, list.data])

  const saved = (action: Action) => {
    queryClient.setQueryData<Action[]>(actionsKey(code), (prev) => {
      const rest = (prev ?? []).filter((a) => a.no !== action.no)
      return [...rest, action].sort((a, b) => a.no - b.no)
    })
    void queryClient.invalidateQueries({ queryKey: actionsKey(code) })
    router.refresh()
  }

  return (
    <section
      id="actions"
      aria-labelledby="cmp-actions-title"
      className="flex scroll-mt-24 flex-col gap-5 rounded-2xl border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="cmp-actions-title" className="text-base font-black text-brand">
          {t('title')}
        </h2>
        {done ? (
          <span
            role="status"
            className="inline-flex items-center gap-1 rounded-full bg-st-accepted/12 px-2.5 py-0.5 text-xs font-black text-st-accepted"
          >
            <BadgeCheck aria-hidden className="m-check-pop size-3.5" />
            {t('done')}
          </span>
        ) : null}
        {canAdd ? (
          <Button
            type="button"
            size="sm"
            className="ml-auto rounded-full"
            disabled={items.length === 0}
            title={items.length === 0 ? t('noNoncompliant') : undefined}
            onClick={() => setForm({ action: null })}
          >
            <Plus aria-hidden className="size-4" />
            {t('add')}
          </Button>
        ) : null}
      </div>

      {total > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-surface-2">
            {BAND_ORDER.map((s) => (
              <span
                key={s}
                className={cn(
                  'h-full transition-[width] duration-700 ease-out motion-reduce:transition-none',
                  BAND[s],
                )}
                style={{ width: `${(count(s) / total) * 100}%` }}
              />
            ))}
          </span>
          <p className="text-xs text-muted tabular-nums">
            {t('progress', {
              closed: count('closed'),
              resolved: count('resolved'),
              open: count('open'),
              total,
            })}
          </p>
        </div>
      ) : null}

      {list.isError ? (
        <Alert tone="error">{problem(list.error)}</Alert>
      ) : list.isPending ? (
        <SkeletonList rows={2} itemClassName="h-20" />
      ) : total === 0 ? (
        <p className="text-sm text-muted">{t('empty')}</p>
      ) : (
        STATUSES.map((status) => {
          const rows = actions
            .filter((a) => a.status === status)
            .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.no - b.no)
          if (rows.length === 0) return null
          return (
            <div key={status} className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-xs font-black tracking-wide text-muted">
                {t(`group.${status}`)}
                <span className="rounded-full bg-surface-2 px-2 py-0.5 tabular-nums">{rows.length}</span>
              </h3>
              <ul className="flex flex-col gap-2">
                {rows.map((a) => (
                  <ActionRow
                    key={a.no}
                    code={code}
                    action={a}
                    citation={a.citation || actionCitation(code, versionNo, a.no, a.title)}
                    focused={a.no === focus}
                    questions={questions}
                    moves={movesFor(a, meId, overseer)}
                    editable={a.status === 'open' && (a.createdBy.id === meId || assessorId === meId)}
                    onEdit={() => setForm({ action: a })}
                    onSaved={saved}
                  />
                ))}
              </ul>
            </div>
          )
        })
      )}

      {form ? (
        <ActionFormDialog
          key={form.action?.no ?? 'new'}
          code={code}
          systemId={systemId}
          action={form.action}
          items={items}
          open
          onOpenChange={(open) => (open ? undefined : setForm(null))}
          onDone={(action) => {
            setForm(null)
            saved(action)
          }}
        />
      ) : null}
    </section>
  )
}

/** 서버 규칙(FR-035)과 같은 판단 */
function movesFor(a: Action, meId: string, overseer: boolean): ActionMove[] {
  const out: ActionMove[] = []
  if (a.status === 'open' && a.assignee.id === meId) out.push('resolve')
  if (a.status === 'resolved' && overseer) out.push('close')
  if (a.status !== 'open' && overseer) out.push('reopen')
  return out
}

function ActionRow({
  code,
  action: a,
  citation,
  focused,
  questions,
  moves,
  editable,
  onEdit,
  onSaved,
}: {
  code: string
  action: Action
  citation: string
  focused: boolean
  questions: Record<string, string>
  moves: ActionMove[]
  editable: boolean
  onEdit: () => void
  onSaved: (a: Action) => void
}) {
  const t = useTranslations('compliance.actions')
  const [expanded, setExpanded] = useState(focused)
  const closed = a.status === 'closed'
  const late = a.overdue && !closed
  const bodyId = `action-${a.no}-body`
  return (
    <li
      id={`action-${a.no}`}
      className={cn(
        'scroll-mt-24 overflow-hidden rounded-xl border transition-shadow',
        late ? 'border-st-rejected/30 bg-st-rejected/[0.03]' : 'bg-background',
        focused && 'ring-2 ring-primary/60 motion-safe:animate-[pulse_1.2s_ease-in-out_2]',
        closed && 'opacity-75',
      )}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5 py-3 pr-3 pl-4">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-start gap-2 text-left"
        >
          <ChevronDown
            aria-hidden
            className={cn(
              'mt-0.5 size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none',
              expanded && 'rotate-180',
            )}
          />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-brand">{`A-${a.no}`}</span>
              <span
                className={cn('inline-flex items-center gap-1.5 text-xs font-bold', STATUS_TONE[a.status])}
              >
                <span aria-hidden className={cn('size-2 rounded-full', BAND[a.status])} />
                {t(`status.${a.status}`)}
              </span>
            </span>
            <span
              className={cn('mt-1 block text-sm font-bold', closed && 'line-through decoration-muted/50')}
            >
              {a.title}
            </span>
          </span>
        </button>
        <span className="flex flex-col items-end gap-1 text-xs">
          <span className="font-bold">{a.assignee.name}</span>
          <span
            className={cn(
              'inline-flex items-center gap-1 tabular-nums',
              late ? 'font-black text-st-rejected' : 'text-muted',
            )}
          >
            {late ? (
              <AlertTriangle aria-hidden className="size-3.5 motion-safe:animate-pulse" />
            ) : (
              <CalendarClock aria-hidden className="size-3.5" />
            )}
            {late
              ? t('overdue', { date: formatKstDate(a.dueOn) })
              : t('due', { date: formatKstDate(a.dueOn) })}
          </span>
        </span>
        <CopyCitationButton text={citation} />
      </div>

      <div className="flex flex-wrap gap-1.5 px-4 pb-3 pl-10">
        {a.itemKeys.map((key) => (
          <a
            key={key}
            href={`#item-${key}`}
            title={questions[key]}
            className="rounded-full bg-st-rejected/10 px-2 py-0.5 font-mono text-[11px] font-bold text-st-rejected hover:bg-st-rejected/18"
          >
            {key}
          </a>
        ))}
      </div>

      {expanded ? (
        <div id={bodyId} className="m-row-expand flex flex-col gap-3 border-t px-4 py-3">
          {a.body ? <Markdown className="text-sm" source={a.body} /> : null}
          <div>
            <h4 className="mb-2 text-xs font-black text-muted">{t('events')}</h4>
            <ol className="relative flex flex-col gap-2 pl-4">
              <span aria-hidden className="absolute top-1 bottom-1 left-[3px] w-px bg-surface-2" />
              {a.events.length === 0 ? (
                <TimelineItem
                  dot={EVENT_DOT['created'] ?? 'bg-link'}
                  label={t('event.created')}
                  actor={a.createdBy.name}
                  at={a.createdAt}
                  note={null}
                />
              ) : null}
              {a.events.map((e, i) => (
                <TimelineItem
                  key={`${e.at}:${i}`}
                  dot={EVENT_DOT[e.kind] ?? 'bg-muted/50'}
                  label={t(`event.${e.kind}`)}
                  actor={e.actor.name}
                  at={e.at}
                  note={e.note}
                  links={e.links}
                />
              ))}
            </ol>
          </div>
        </div>
      ) : null}

      {moves.length > 0 || editable ? (
        <div className="flex flex-wrap gap-2 border-t bg-surface/60 px-4 py-2">
          {moves.map((move) => (
            <ActionTransitionDialog
              key={move}
              code={code}
              action={a}
              move={move}
              onDone={onSaved}
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant={move === 'reopen' ? 'outline' : 'primary'}
                  className="h-7 rounded-full text-xs"
                >
                  {t(`move.${move}`)}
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
  links = [],
}: {
  dot: string
  label: string
  actor: string
  at: string
  note: string | null
  links?: { name: string; url: string }[]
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
      {links.length > 0 ? (
        <span className="mt-0.5 flex flex-wrap gap-2">
          {links.map((l) => (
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
