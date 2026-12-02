'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, CalendarClock, ChevronDown, Pencil, Plus, ShieldAlert } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatRelative } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Citation } from '@/shared/ui/citation'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { SkeletonList } from '@/shared/ui/skeleton'
import { type FindingAction, FindingActionDialog } from './finding-action-dialog'
import { type FindingPrefill, FindingFormDialog } from './finding-form'
import { SeverityBadge } from './review-badges'

type Finding = Schemas['FindingDto']
type Conflict = Schemas['ReviewConflictDto']
type Group = 'open' | 'resolved' | 'done'

const GROUPS: readonly Group[] = ['open', 'resolved', 'done']
const groupOf = (f: Finding): Group =>
  f.status === 'open' ? 'open' : f.status === 'resolved' ? 'resolved' : 'done'
const SEVERITY_RANK = { high: 0, medium: 1, low: 2 } as const
const SEVERITIES = ['high', 'medium', 'low'] as const
const STRIPE = { high: 'bg-st-rejected', medium: 'bg-st-needs', low: 'bg-muted/40' } as const
const EVENT_DOT: Record<string, string> = {
  created: 'bg-link',
  resolved: 'bg-st-review',
  closed: 'bg-st-accepted',
  accepted: 'bg-st-waiver',
  reopened: 'bg-st-rejected',
}

/** "BSL-TA-0003@v2 #7" → 근거 인용 */
function groundOfCitation(citation: string): FindingPrefill['grounds'][number] | null {
  const m = /^([A-Z]+-[A-Z0-9-]+)@v(\d+)(?:\s*#(\d+))?$/.exec(citation.trim())
  if (!m?.[1] || !m[2]) return null
  return {
    code: m[1],
    versionNo: Number(m[2]),
    ...(m[3] ? { itemNo: Number(m[3]) } : {}),
    label: citation,
    title: null,
    retired: false,
  }
}

/**
 * 지적사항 패널(005 US4): 상태별 묶음(열림·조치함·닫힘), 심각도 띠, 기한·초과, 이력 타임라인.
 * 결재자에게는 기준선 어긋남이 지적사항 후보로 보인다(FR-024). 동작 단추는 서버 규칙(FR-023)과 같은 사람에게만 보인다.
 */
export function FindingsPanel({
  code,
  systemId,
  ownerId,
  meId,
  reviewerIds,
  canAdd,
  items,
  technologies,
}: {
  code: string
  systemId: string
  ownerId: string
  meId: string
  reviewerIds: string[]
  canAdd: boolean
  items: Schemas['ChecklistItemDto'][]
  technologies: { id: string; name: string }[]
}) {
  const technologyName = (id: string) => technologies.find((x) => x.id === id)?.name ?? id
  const t = useTranslations('reviews.findings')
  const tg = useTranslations('reviews.findings.group')
  const router = useRouter()
  const queryClient = useQueryClient()
  const focus = Number(useSearchParams().get('finding'))
  const [form, setForm] = useState<{ finding: Finding | null; prefill: FindingPrefill | null } | null>(null)
  const list = useQuery({
    queryKey: ['review-findings', code],
    queryFn: () => unwrap(api.GET('/api/v1/reviews/{code}/findings', { params: { path: { code } } })),
  })
  const readiness = useQuery({
    queryKey: ['review-readiness', code],
    enabled: canAdd,
    queryFn: () => unwrap(api.GET('/api/v1/reviews/{code}/readiness', { params: { path: { code } } })),
  })
  const findings = list.data ?? []
  const isReviewer = reviewerIds.includes(meId)
  const cited = new Set(findings.flatMap((f) => f.grounds.map((g) => g.label)))
  const candidates = (readiness.data?.conflicts ?? []).filter((c) => !cited.has(c.citation))

  useEffect(() => {
    if (!focus || !list.data) return
    document.getElementById(`finding-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focus, list.data])

  const saved = (finding: Finding) => {
    queryClient.setQueryData<Finding[]>(['review-findings', code], (prev) => {
      const rest = (prev ?? []).filter((f) => f.no !== finding.no)
      return [...rest, finding].sort((a, b) => a.no - b.no)
    })
    void queryClient.invalidateQueries({ queryKey: ['review-findings', code] })
    router.refresh()
  }

  const fromConflict = (c: Conflict) => {
    const ground = groundOfCitation(c.citation)
    setForm({
      finding: null,
      prefill: {
        title: t('conflictTitle', { technology: technologyName(c.technologyId), level: c.level }),
        severity: 'high',
        grounds: ground ? [ground] : [],
      },
    })
  }

  return (
    <section
      aria-labelledby="findings-title"
      className="flex flex-col gap-5 rounded-2xl border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="findings-title" className="text-base font-black text-brand">
          {t('title')}
        </h2>
        <SeverityMeter findings={findings} />
        {canAdd ? (
          <Button
            type="button"
            size="sm"
            className="ml-auto rounded-full"
            onClick={() => setForm({ finding: null, prefill: null })}
          >
            <Plus aria-hidden className="size-4" />
            {t('add')}
          </Button>
        ) : null}
      </div>

      {canAdd && candidates.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed border-st-rejected/40 bg-st-rejected/5 p-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-black text-st-rejected">
            <ShieldAlert aria-hidden className="size-4" />
            {t('candidates')}
          </p>
          <ul className="flex flex-col gap-1.5">
            {candidates.map((c) => (
              <li
                key={`${c.technologyId}:${c.citation}`}
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                <span className="font-bold">{technologyName(c.technologyId)}</span>
                <span className="text-xs text-muted">
                  {c.citation} · {c.versionLabel}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="ml-auto h-7 rounded-full text-xs"
                  onClick={() => fromConflict(c)}
                >
                  {t('fromConflict')}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {list.isPending ? (
        <SkeletonList rows={3} itemClassName="h-20" />
      ) : findings.length === 0 ? (
        <p className="text-sm text-muted">{t('empty')}</p>
      ) : (
        GROUPS.map((group) => {
          const rows = findings
            .filter((f) => groupOf(f) === group)
            .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.no - b.no)
          if (rows.length === 0) return null
          return (
            <div key={group} className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-xs font-black tracking-wide text-muted">
                {tg(group)}
                <span className="rounded-full bg-surface-2 px-2 py-0.5 tabular-nums">{rows.length}</span>
              </h3>
              <ul className="flex flex-col gap-2">
                {rows.map((f) => (
                  <FindingRow
                    key={f.no}
                    code={code}
                    finding={f}
                    focused={f.no === focus}
                    items={items}
                    actions={actionsFor(f, meId, isReviewer)}
                    editable={f.status === 'open' && (f.createdBy.id === meId || isReviewer)}
                    onEdit={() => setForm({ finding: f, prefill: null })}
                    onSaved={saved}
                  />
                ))}
              </ul>
            </div>
          )
        })
      )}

      {form ? (
        <FindingFormDialog
          key={form.finding?.no ?? 'new'}
          code={code}
          systemId={systemId}
          ownerId={ownerId}
          items={items}
          finding={form.finding}
          prefill={form.prefill}
          open
          onOpenChange={(open) => (open ? undefined : setForm(null))}
          onDone={(finding) => {
            setForm(null)
            saved(finding)
          }}
        />
      ) : null}
    </section>
  )
}

/** 서버 규칙(FR-023)과 같은 판단: 조치함은 담당자, 종결·다시 열기는 지적자·결재자, 수용은 결재자 */
function actionsFor(f: Finding, meId: string, isReviewer: boolean): FindingAction[] {
  const checker = f.createdBy.id === meId || isReviewer
  const out: FindingAction[] = []
  if (f.status === 'open' && f.assignee.id === meId) out.push('resolve')
  if (f.status === 'resolved' && checker) out.push('close', 'reopen')
  if ((f.status === 'open' || f.status === 'resolved') && isReviewer) out.push('accept')
  return out
}

function SeverityMeter({ findings }: { findings: Finding[] }) {
  const t = useTranslations('reviews.findings')
  const open = findings.filter((f) => f.status === 'open' || f.status === 'resolved')
  if (findings.length === 0) return null
  const count = (s: Finding['severity']) => open.filter((f) => f.severity === s).length
  const high = count('high')
  const medium = count('medium')
  const low = count('low')
  const total = Math.max(findings.length, 1)
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="flex h-1.5 w-24 overflow-hidden rounded-full bg-st-accepted/30">
        {SEVERITIES.map((s) => (
          <span
            key={s}
            className={cn('h-full transition-[width] duration-700 ease-out', STRIPE[s])}
            style={{ width: `${(count(s) / total) * 100}%` }}
          />
        ))}
      </span>
      <span className="text-xs text-muted tabular-nums">{t('counts', { high, medium, low })}</span>
    </span>
  )
}

function FindingRow({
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
