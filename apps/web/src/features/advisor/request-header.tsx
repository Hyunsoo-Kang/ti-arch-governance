'use client'

import type { Schemas } from '@tig/api-client'
import { Ban, Check, Clock, EyeOff, Paperclip, RefreshCw, ShieldCheck, Shuffle, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { AutoScopeChip } from './scope-confidence'

type AiRequest = Schemas['AiRequestDto']
export const RUNNING = new Set(['queued', 'scoping', 'researching', 'verifying'])
const STEPS = ['scoping', 'researching', 'verifying', 'completed'] as const
const MASK = /(\[가림:[^\]]+\])/

/** 화면을 그린 뒤 1초마다 지금 시각(서버 그리기와 어긋나지 않게 처음엔 null) */
export function useNow(active: boolean): number | null {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = window.setTimeout(tick, 0)
    const id = active ? window.setInterval(tick, 1000) : undefined
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [active])
  return now
}

/** 경과 시간 "03:07" / "1:02:09" */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** 가린 자리("[가림:전화]")를 작은 표로 바꿔 보인다. 원문 표기는 요구사항 패널에 그대로 있다 */
export function MaskedText({ text }: { text: string }) {
  const t = useTranslations('advisor.request.header')
  return text.split(MASK).map((part, i) =>
    i % 2 === 1 ? (
      <span
        key={`${i}-${part}`}
        className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-surface-2 px-1.5 align-[0.1em] text-[0.72em] leading-5 font-bold text-muted"
      >
        <EyeOff aria-hidden className="size-3" />
        <span className="sr-only">{t('masked')} </span>
        {part.slice(4, -1)}
      </span>
    ) : (
      part
    ),
  )
}

const STATUS_TONE: Record<string, string> = {
  queued: 'bg-st-review/10 text-st-review',
  scoping: 'bg-st-review/10 text-st-review',
  researching: 'bg-st-review/10 text-st-review',
  verifying: 'bg-st-review/10 text-st-review',
  awaiting_scope: 'bg-st-needs/10 text-st-needs',
  completed: 'bg-st-accepted/10 text-st-accepted',
  failed: 'bg-danger/10 text-danger',
  canceled: 'bg-surface-2 text-muted',
}

function Chip({ icon, children, className }: { icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <li
      className={cn(
        'inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-background px-2.5 text-xs font-bold text-foreground shadow-[inset_0_0_0_1px_var(--border)]',
        className,
      )}
    >
      {icon}
      <span className="truncate">{children}</span>
    </li>
  )
}

/** 요청 머리(요구사항 첫머리·상태·범위·첨부·시각)와 진행 단계 */
export function RequestHeader({
  request,
  divisions,
}: {
  request: AiRequest
  divisions: { code: string; name: string }[]
}) {
  const t = useTranslations('advisor.request')
  const ta = useTranslations('area')
  const ts = useTranslations('advisor.scope')
  const judgment = request.proposedScope?.judgment
  const divisionName = (code: string) => divisions.find((d) => d.code === code)?.name ?? code
  const live = RUNNING.has(request.status) || request.status === 'awaiting_scope'
  const scope = [
    request.division ? (divisions.find((d) => d.code === request.division)?.name ?? request.division) : null,
    request.project?.name ?? null,
    request.system?.name ?? null,
  ].filter((p): p is string => Boolean(p))
  const excerpt = request.excerpt || request.target || t('header.noExcerpt')
  return (
    <section
      aria-label={t('header.label')}
      className="m-rise flex flex-col gap-5 rounded-2xl bg-surface p-5 shadow-card sm:p-6"
    >
      <ul className="flex flex-wrap items-center gap-2">
        <li
          className={cn(
            'inline-flex h-7 items-center gap-2 rounded-full px-2.5 text-xs font-black',
            STATUS_TONE[request.status],
          )}
        >
          <span aria-hidden className="relative grid size-2 place-items-center">
            {live ? <span className="m-ping absolute inset-0 rounded-full bg-current" /> : null}
            <span className="size-2 rounded-full bg-current" />
          </span>
          {t(`status.${request.status}`)}
        </li>
        {scope.length === 0 ? (
          request.status === 'awaiting_scope' ? null : (
            <Chip className="text-muted">{t('noScope')}</Chip>
          )
        ) : (
          scope.map((p) => <Chip key={p}>{p}</Chip>)
        )}
        {judgment?.autoConfirmed ? (
          <AutoScopeChip
            judgment={judgment}
            reason={request.proposedScope?.reason ?? ''}
            divisionName={divisionName}
            projectLabel={(choice) =>
              choice === 'none'
                ? ts('noProject')
                : choice === request.project?.code
                  ? request.project.name
                  : choice
            }
          />
        ) : null}
        {request.areas.length > 0 ? (
          <li className="inline-flex items-center gap-1">
            <span className="sr-only">{t('header.areas')}</span>
            <ul className="flex items-center gap-1">
              {request.areas.map((a) => (
                <li
                  key={a}
                  title={ta(a as 'AA')}
                  className="inline-flex h-7 items-center rounded-full bg-primary/10 px-2.5 font-mono text-xs font-black text-primary"
                >
                  {a}
                  <span className="sr-only"> {ta(a as 'AA')}</span>
                </li>
              ))}
            </ul>
          </li>
        ) : null}
        {request.attachments.length > 0 ? (
          <Chip icon={<Paperclip aria-hidden className="size-3.5 text-muted" />}>
            {t('header.files', { n: request.attachments.length })}
          </Chip>
        ) : null}
        {request.verifiedRate !== null && request.status === 'completed' ? (
          <Chip icon={<ShieldCheck aria-hidden className="size-3.5 text-st-accepted" />}>
            {t('header.verified', { n: Math.round(request.verifiedRate * 100) })}
          </Chip>
        ) : null}
        {request.providerNote === 'fallback' ? (
          <Chip icon={<Shuffle aria-hidden className="size-3.5 text-muted" />}>{t('header.fallback')}</Chip>
        ) : null}
        {request.regenerateOf ? (
          <Chip icon={<RefreshCw aria-hidden className="size-3.5 text-muted" />}>
            {t('header.regenerated')}
          </Chip>
        ) : null}
        <Chip className="text-muted sm:ml-auto" icon={<Clock aria-hidden className="size-3.5" />}>
          <time dateTime={request.createdAt}>
            {t('header.created', { at: formatKstDateTime(request.createdAt) })}
          </time>
        </Chip>
      </ul>
      <p className="line-clamp-3 text-lg leading-relaxed font-bold break-keep text-foreground sm:text-xl">
        <MaskedText text={excerpt} />
      </p>
      <Stepper status={request.status} toolCalls={request.progress.toolCalls} />
    </section>
  )
}

type Mode = 'run' | 'wait' | 'failed' | 'canceled'

function position(status: string, toolCalls: number): { at: number; mode: Mode } {
  switch (status) {
    case 'completed':
      return { at: STEPS.length, mode: 'run' }
    case 'awaiting_scope':
      return { at: 0, mode: 'wait' }
    case 'researching':
      return { at: 1, mode: 'run' }
    case 'verifying':
      return { at: 2, mode: 'run' }
    case 'failed':
      return { at: toolCalls > 0 ? 1 : 0, mode: 'failed' }
    case 'canceled':
      return { at: 0, mode: 'canceled' }
    default:
      return { at: 0, mode: 'run' }
  }
}

const SUB = { wait: 'waiting', failed: 'failed', canceled: 'canceled' } as const

const NODE: Record<Mode, string> = {
  run: 'bg-primary text-white',
  wait: 'bg-st-needs text-background',
  failed: 'bg-danger text-background',
  canceled: 'bg-surface-2 text-muted',
}

/** 범위 → 조사 → 인용 확인 → 완료. 끝난 단계는 체크, 지금 단계는 채움+맥박, 남은 단계는 흐리게 */
function Stepper({ status, toolCalls }: { status: string; toolCalls: number }) {
  const t = useTranslations('advisor.request')
  const { at, mode } = position(status, toolCalls)
  return (
    <ol aria-label={t('stepper.label')} className="grid grid-cols-4">
      {STEPS.map((step, i) => {
        const done = i < at
        const current = i === at
        const sub = done
          ? t('stepper.done')
          : current
            ? mode === 'run'
              ? t(`status.${status}`)
              : t(`stepper.${SUB[mode]}`)
            : t('stepper.todo')
        return (
          <li key={step} aria-current={current ? 'step' : undefined} className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center">
              <span
                className={cn(
                  'relative grid size-8 shrink-0 place-items-center rounded-full font-mono text-xs font-black transition-colors duration-500 motion-reduce:transition-none',
                  done
                    ? 'bg-st-accepted text-background'
                    : current
                      ? NODE[mode]
                      : 'bg-background text-muted shadow-[inset_0_0_0_1.5px_var(--border)]',
                )}
              >
                {current && (mode === 'run' || mode === 'wait') ? (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute -inset-1 animate-pulse rounded-full ring-2 motion-reduce:animate-none',
                      mode === 'wait' ? 'ring-st-needs/40' : 'ring-primary/40',
                    )}
                  />
                ) : null}
                <span aria-hidden className="relative">
                  {done ? (
                    <Check className="m-check-pop size-4" strokeWidth={3} />
                  ) : current && mode === 'failed' ? (
                    <X className="size-4" strokeWidth={3} />
                  ) : current && mode === 'canceled' ? (
                    <Ban className="size-4" />
                  ) : (
                    i + 1
                  )}
                </span>
              </span>
              {i < STEPS.length - 1 ? (
                <span
                  aria-hidden
                  className="mx-1.5 h-1 flex-1 overflow-hidden rounded-full bg-border sm:mx-2"
                >
                  <span
                    className="block h-full origin-left rounded-full bg-st-accepted transition-transform duration-700 ease-out motion-reduce:transition-none"
                    style={{ transform: `scaleX(${done ? 1 : 0})` }}
                  />
                  {current && mode === 'run' ? (
                    <span className="m-progress -mt-1 block h-full w-1/2 rounded-full bg-primary/50" />
                  ) : null}
                </span>
              ) : null}
            </div>
            <div className="min-w-0 pr-1">
              <p
                className={cn(
                  'truncate text-xs font-black sm:text-sm',
                  done || current ? 'text-foreground' : 'text-muted',
                )}
              >
                {t(`steps.${step}`)}
              </p>
              <p className="truncate text-[11px] font-bold text-muted">{sub}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
