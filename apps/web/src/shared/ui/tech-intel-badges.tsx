'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, CalendarClock, ShieldAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

type Intel = Schemas['TechIntelDto']
type Severity = NonNullable<Schemas['TechVulnerabilityDto']['severity']>

const SEVERITY_TONE: Record<Severity, string> = {
  CRITICAL: 'bg-st-rejected text-white',
  HIGH: 'bg-st-rejected/15 text-st-rejected',
  MODERATE: 'bg-st-needs/15 text-st-needs',
  LOW: 'bg-surface-2 text-muted',
}

const serious = (intel: Intel) =>
  intel.vulnerabilities.bySeverity.CRITICAL + intel.vulnerabilities.bySeverity.HIGH

/** 버전의 지원 종료·취약점 배지 한 줄(043·045). 아무 일 없으면 그리지 않는다 */
export function IntelBadges({ intel, className }: { intel: Intel | null; className?: string }) {
  const t = useTranslations('baselines.intel')
  if (!intel) return null
  const state = intel.cycle?.state
  const vulns = intel.vulnerabilities.total
  if (state !== 'eol' && state !== 'soon' && vulns === 0) return null
  return (
    <span className={cn('flex flex-wrap items-center gap-1 text-[11px] font-semibold', className)}>
      {state === 'eol' || state === 'soon' ? (
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-1.5 py-px',
            state === 'eol' ? 'bg-st-rejected/15 text-st-rejected' : 'bg-st-needs/15 text-st-needs',
          )}
        >
          <CalendarClock aria-hidden className="size-3" />
          {state === 'eol' ? t('eol') : t('eolSoon')}
        </span>
      ) : null}
      {vulns > 0 ? (
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-1.5 py-px',
            serious(intel) > 0 ? 'bg-st-rejected/15 text-st-rejected' : 'bg-st-needs/15 text-st-needs',
          )}
        >
          <ShieldAlert aria-hidden className="size-3" />
          {t('vulnCount', { n: vulns })}
        </span>
      ) : null}
    </span>
  )
}

/** 알려진 취약점 목록(심각한 순, osv.dev 링크) */
export function VulnLinks({ vulns }: { vulns: Intel['vulnerabilities']['top'] }) {
  if (vulns.length === 0) return null
  return (
    <ul className="flex flex-col gap-1">
      {vulns.map((v) => (
        <li key={v.osvId}>
          <a
            href={`https://osv.dev/vulnerability/${encodeURIComponent(v.osvId)}`}
            target="_blank"
            rel="noreferrer"
            className="group flex items-start gap-1.5 rounded-lg px-1.5 py-1 text-xs hover:bg-surface-2"
          >
            {v.severity ? (
              <span
                className={cn(
                  'mt-px shrink-0 rounded px-1 text-[10px] font-black',
                  SEVERITY_TONE[v.severity],
                )}
              >
                {v.severity}
              </span>
            ) : null}
            <span className="min-w-0">
              <span className="font-mono font-bold group-hover:underline">{v.cve ?? v.osvId}</span>{' '}
              <span className="text-muted">{v.summary}</span>
            </span>
            <ArrowUpRight aria-hidden className="mt-0.5 size-3 shrink-0 text-muted" />
          </a>
        </li>
      ))}
    </ul>
  )
}
