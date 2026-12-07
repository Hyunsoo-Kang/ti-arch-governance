'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowRight, ChevronRight, FileInput } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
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
 * 사전영업 → RFP 여정(047): 지금 보는 결과가 어느 단계인지와 앞뒤 단계를 한 줄로.
 * 이어진 단계는 링크, 아직 없는 단계는 흐리게
 */
export function StageJourney({ request, canContinue }: { request: AiRequest; canContinue: boolean }) {
  const t = useTranslations('advisor.stage.journey')
  const presales = request.stage === 'presales'
  const next = request.continuations[0]
  const steps: { stage: AdviceStage; current: boolean; href?: string; note?: string }[] = [
    presales
      ? { stage: 'presales', current: true }
      : request.basedOn
        ? {
            stage: 'presales',
            current: false,
            href: routes.advisor.detail(request.basedOn.id),
            note: request.basedOn.displayId,
          }
        : { stage: 'presales', current: false, note: t('skipped') },
    !presales
      ? { stage: 'rfp', current: true }
      : next
        ? { stage: 'rfp', current: false, href: routes.advisor.detail(next.id), note: next.displayId }
        : {
            stage: 'rfp',
            current: false,
            note: t('next'),
            ...(canContinue ? { href: routes.advisor.continueFrom(request.id) } : {}),
          },
  ]
  return (
    <nav aria-label={t('label')}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        {steps.map((step, i) => {
          const label = (
            <>
              <span className={step.current ? cn('font-black', STAGE_META[step.stage].text) : 'font-bold'}>
                {t(`${step.stage}.title`)}
              </span>
              {step.note ? <span className="ml-1.5 text-xs text-muted">{step.note}</span> : null}
            </>
          )
          return (
            <li key={step.stage} className="flex items-center gap-2">
              {i > 0 ? <ChevronRight aria-hidden className="size-3.5 text-muted" /> : null}
              {step.href ? (
                <Link
                  href={step.href}
                  className="rounded hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  {label}
                </Link>
              ) : (
                <span
                  aria-current={step.current ? 'step' : undefined}
                  className={step.current ? undefined : 'text-muted'}
                >
                  {label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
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
