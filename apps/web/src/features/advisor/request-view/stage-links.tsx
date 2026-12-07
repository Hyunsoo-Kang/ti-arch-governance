'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowRight, Check, FileInput } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { Button } from '@/shared/ui/button'
import type { AdviceStage } from '../advice-sections'
import { StatusPill } from '../request-list'
import { STAGE_META } from '../stage-badge'

type Continuation = Schemas['AiContinuationDto']
type AiRequest = Schemas['AiRequestDto']

/**
 * 사전영업 → RFP 여정(047): 지금 보는 결과가 어느 단계인지, 앞뒤 단계와 이어졌는지 한 줄로.
 * 이어진 단계는 링크, 아직 없는 단계는 점선으로 비워 둔다
 */
export function StageJourney({ request, canContinue }: { request: AiRequest; canContinue: boolean }) {
  const t = useTranslations('advisor.stage.journey')
  const presales = request.stage === 'presales'
  const next = request.continuations[0]
  const before: ReactNode = presales ? (
    <Node stage="presales" state="current" />
  ) : request.basedOn ? (
    <Node
      stage="presales"
      state="done"
      href={routes.advisor.detail(request.basedOn.id)}
      note={request.basedOn.displayId}
    />
  ) : (
    <Node stage="presales" state="empty" note={t('skipped')} />
  )
  const after: ReactNode = !presales ? (
    <Node stage="rfp" state="current" />
  ) : next ? (
    <Node stage="rfp" state="done" href={routes.advisor.detail(next.id)} note={next.displayId} />
  ) : (
    <Node
      stage="rfp"
      state="empty"
      note={t('next')}
      {...(canContinue ? { href: routes.advisor.continueFrom(request.id) } : {})}
    />
  )
  const linked = presales ? Boolean(next) : Boolean(request.basedOn)
  return (
    <nav aria-label={t('label')} className="m-rise flex items-stretch gap-2 max-sm:flex-col">
      {before}
      <span aria-hidden className="relative flex min-w-10 flex-1 items-center max-sm:hidden">
        <span
          className={cn(
            'h-0.5 w-full',
            linked ? 'm-dash-flow text-st-needs' : 'border-t-2 border-dashed border-border',
          )}
        />
        <ArrowRight className="absolute right-0 size-4 text-muted" />
      </span>
      {after}
    </nav>
  )
}

function Node({
  stage,
  state,
  href,
  note,
}: {
  stage: AdviceStage
  state: 'current' | 'done' | 'empty'
  href?: string
  note?: string
}) {
  const t = useTranslations('advisor.stage.journey')
  const meta = STAGE_META[stage]
  const body = (
    <>
      <span
        aria-hidden
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full',
          state === 'current' && cn(meta.fill, 'text-background'),
          state === 'done' && meta.tag,
          state === 'empty' && 'bg-surface-2 text-muted',
        )}
      >
        {state === 'done' ? <Check className="size-4" /> : <meta.Icon className="size-4" />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2">
          <span className={cn('text-sm font-black', state === 'empty' ? 'text-muted' : 'text-foreground')}>
            {t(`${stage}.title`)}
          </span>
          {state === 'current' ? (
            <span className={cn('rounded-full px-1.5 text-[10px] font-black', meta.tag)}>{t('now')}</span>
          ) : null}
        </span>
        <span className="truncate text-[11px] text-muted">{note ?? t(`${stage}.hint`)}</span>
      </span>
    </>
  )
  const box = cn(
    'flex min-w-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 sm:w-72',
    state === 'current' && cn('bg-surface shadow-card ring-2', meta.ring),
    state === 'done' && 'bg-surface shadow-card',
    state === 'empty' && 'border border-dashed border-border',
  )
  if (!href)
    return (
      <div aria-current={state === 'current' ? 'step' : undefined} className={box}>
        {body}
      </div>
    )
  return (
    <Link
      href={href}
      className={cn(
        box,
        'transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0',
      )}
    >
      {body}
    </Link>
  )
}

/** 사전영업 → RFP 이어가기(047 US3). 부문·프로젝트·현행 시스템을 이어받은 새 요청 화면으로 */
export function ContinueToRfp({ id }: { id: string }) {
  const t = useTranslations('advisor.stage')
  return (
    <Button asChild className="group w-full rounded-full">
      <Link href={routes.advisor.continueFrom(id)}>
        <FileInput aria-hidden className="size-4" />
        {t('continue')}
        <ArrowRight
          aria-hidden
          className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </Button>
  )
}

/** 이 사전영업에서 이어간 요청들 */
export function Continuations({ items }: { items: readonly Continuation[] }) {
  const ts = useTranslations('advisor.request.status')
  if (items.length === 0) return null
  return (
    <ol className="flex flex-col">
      {items.map((c) => (
        <li key={c.id}>
          <Link
            href={routes.advisor.detail(c.id)}
            className="flex items-center gap-2 rounded-lg px-2 py-2 transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-mono text-xs font-bold text-foreground">{c.displayId}</span>
              <time dateTime={c.createdAt} className="text-[11px] text-muted">
                {formatKstDateTime(c.createdAt)}
              </time>
            </span>
            <span className="ml-auto">
              <StatusPill status={c.status} label={ts(c.status)} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}
