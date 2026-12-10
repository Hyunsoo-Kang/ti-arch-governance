'use client'

import type { Schemas } from '@tig/api-client'
import { Check, CircleHelp, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'

type Transition = Schemas['TransitionDto']
export type Verdict = Schemas['VerdictDto']

export const VERDICT_TONE: Record<string, string> = {
  ok: 'bg-st-accepted/12 text-st-accepted',
  blocked: 'bg-st-rejected/12 text-st-rejected',
  unknown: 'bg-st-needs/12 text-st-needs',
}

export function VerdictIcon({ verdict, className }: { verdict: string; className?: string }) {
  const Icon = verdict === 'ok' ? Check : verdict === 'blocked' ? X : CircleHelp
  return <Icon aria-hidden strokeWidth={2.25} className={cn('size-3.5', className)} />
}

/** 원인 설명(불가·확인 중 솔루션) — title·스크린 리더용 */
export function useVerdictCause() {
  const t = useTranslations('clientSolutions.matrix')
  return (v: Verdict) =>
    [
      v.blockedBy.length > 0 ? t('blockedBy', { names: v.blockedBy.join(', ') }) : '',
      v.checking.length > 0 ? t('checking', { names: v.checking.join(', ') }) : '',
    ]
      .filter(Boolean)
      .join(' · ')
}

/**
 * 064 시스템 전환 가능 범위 한 줄(운영 구성 머리). 판정은 API가 계산한 것을 그대로 보인다.
 * 누르면 고객사 솔루션 화면으로 간다
 */
export function TransitionSummary({
  clientId,
  transition,
}: {
  clientId: string
  transition: Transition | null
}) {
  const t = useTranslations('clientSolutions')
  const cause = useVerdictCause()
  const href = routes.clients.solutions(clientId)
  if (!transition)
    return (
      <Link href={href} className="text-[11px] text-muted hover:text-link hover:underline">
        {t('chip.none')}
      </Link>
    )
  const reissue = [...transition.reissue, ...transition.reissuePresumed]
  const verdictLabel = (v: string) => t(`verdict.${v as 'ok'}`)
  const chips: { key: string; label: string; verdict: string; title?: string }[] = [
    {
      key: 'jdk',
      label: transition.highestJdk
        ? t('chip.jdkUpTo', { version: transition.highestJdk })
        : t('chip.jdkNone'),
      verdict: transition.highestJdk ? 'ok' : 'blocked',
    },
    {
      key: 'boot3',
      label: t('chip.boot3', { verdict: verdictLabel(transition.boot3.verdict) }),
      verdict: transition.boot3.verdict,
      title: cause(transition.boot3),
    },
    {
      key: 'container',
      label: t('chip.container', { verdict: verdictLabel(transition.container.verdict) }),
      verdict: transition.container.verdict,
      title: cause(transition.container),
    },
    ...(reissue.length > 0
      ? [
          {
            key: 'reissue',
            label: t('chip.reissue', { n: reissue.length }),
            verdict: 'unknown',
            title: reissue.join(', '),
          },
        ]
      : []),
  ]
  return (
    <Link
      href={href}
      aria-label={t('chip.title')}
      title={t('chip.title')}
      className="flex flex-wrap items-center gap-1 rounded-full text-[11px] hover:opacity-90"
    >
      {chips.map((c) => (
        <span
          key={c.key}
          title={c.title || undefined}
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold',
            VERDICT_TONE[c.verdict],
          )}
        >
          <VerdictIcon verdict={c.verdict} className="size-3" />
          {c.label}
        </span>
      ))}
      {transition.unknownCount > 0 ? (
        <span className="rounded-full bg-surface-2 px-2 py-0.5 font-bold text-muted">
          {t('chip.unknown', { n: transition.unknownCount })}
        </span>
      ) : null}
    </Link>
  )
}
