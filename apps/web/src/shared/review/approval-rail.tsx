import type { Schemas } from '@tig/api-client'
import { Check, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'

type Stage = Schemas['StageProgressDto']
type Decision = Stage['decision']

const DOT: Record<Decision, string> = {
  approved: 'bg-st-accepted',
  rejected: 'bg-st-rejected',
  pending: 'bg-st-review',
  waiting: 'bg-surface-2 ring-1 ring-inset ring-muted/40',
}

const LABEL_TONE: Record<Decision, string> = {
  pending: 'text-st-review',
  approved: 'text-st-accepted',
  rejected: 'text-st-rejected',
  waiting: 'text-muted',
}

/** 점은 장식, 글이 읽힌다 */
export function StageDots({
  stages,
  summary,
}: {
  stages: Stage[]
  summary: (n: number, total: number) => string
}) {
  if (stages.length === 0) return null
  const current = stages.find((s) => s.decision === 'pending')
  const done = stages.filter((s) => s.decision === 'approved').length
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="inline-flex items-center gap-1">
        {stages.map((s) => (
          <span key={s.order} className={cn('size-2 rounded-full', DOT[s.decision])} />
        ))}
      </span>
      <span className="text-xs text-muted tabular-nums">
        {summary(current?.order ?? done, stages.length)}
      </span>
    </span>
  )
}

/** 화면 읽기는 순서 있는 목록으로 읽힌다 */
export function ApprovalRail<S extends Stage>({
  stages,
  label,
  stageAction,
  notRequested,
  anyArea,
  decisionLabel,
}: {
  stages: S[]
  label: string
  /** 역 아래에 붙는 단계별 동작(결재자 바꾸기 등) */
  stageAction?: ((stage: S) => ReactNode) | undefined
  notRequested: string
  anyArea: string
  decisionLabel: (decision: Decision) => string
}) {
  if (stages.length === 0) return <p className="text-sm text-muted">{notRequested}</p>
  return (
    <ol
      aria-label={label}
      className="relative grid gap-y-6"
      style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}
    >
      {stages.map((stage, index) => {
        const next = stages[index + 1]
        const filled = stage.decision === 'approved'
        return (
          <li key={stage.order} className="relative flex flex-col items-center px-2 text-center">
            {next ? (
              <span aria-hidden className="absolute top-5 left-1/2 h-0.5 w-full bg-surface-2">
                <span
                  className={cn(
                    'block h-full origin-left bg-st-accepted transition-transform duration-700 ease-out motion-reduce:transition-none',
                    filled ? 'scale-x-100' : 'scale-x-0',
                  )}
                  style={{ transitionDelay: `${index * 180}ms` }}
                />
              </span>
            ) : null}
            <span
              className={cn(
                'relative z-10 grid size-10 place-items-center rounded-full text-sm font-black text-white shadow-card',
                stage.decision === 'waiting' ? 'bg-background text-muted' : DOT[stage.decision],
              )}
            >
              {stage.decision === 'pending' ? (
                <span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-st-review/40 motion-safe:animate-ping"
                />
              ) : null}
              <span className="relative">
                {stage.decision === 'approved' ? (
                  <Check aria-hidden className="size-5" strokeWidth={3} />
                ) : stage.decision === 'rejected' ? (
                  <X aria-hidden className="size-5" strokeWidth={3} />
                ) : (
                  stage.order
                )}
              </span>
            </span>
            <span className="mt-3 text-[13px] font-black text-brand">{stage.name}</span>
            <span className="text-xs text-muted">{stage.area ?? anyArea}</span>
            <span className="mt-1 text-xs font-bold text-foreground">{stage.reviewer?.name ?? '—'}</span>
            <span className={cn('mt-1 text-[11px] font-bold', LABEL_TONE[stage.decision])}>
              {decisionLabel(stage.decision)}
              {stage.decidedAt ? ` · ${formatKstDate(stage.decidedAt)}` : ''}
            </span>
            {stage.comment ? (
              <q
                title={stage.comment}
                className="mt-1.5 line-clamp-3 max-w-full text-xs break-words whitespace-pre-wrap text-muted"
              >
                {stage.comment}
              </q>
            ) : null}
            {stageAction?.(stage)}
          </li>
        )
      })}
    </ol>
  )
}
