'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, Server, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { isBaselineLevel, LevelBadge } from '@/shared/ui/level-badge'

type Usage = Schemas['UsageTechnologyDto']
type Install = Schemas['UsageInstallDto']

/** 049 기술 레이더 패널: 이 기술을 쓰는 시스템과 설치 버전. 붉은 것(위반·지원 종료·취약점)이 위로 */
export function UsageSection({ usage }: { usage: Usage | undefined }) {
  const t = useTranslations('baselines.radar.usage')
  if (!usage)
    return (
      <div className="flex flex-col gap-1 border-t pt-3">
        <span className="text-xs text-muted">{t('title', { n: 0 })}</span>
        <p className="text-xs text-muted">{t('none')}</p>
      </div>
    )
  const installs = [...usage.installs].sort((a, b) => Number(b.flagged) - Number(a.flagged))
  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      <span className="text-xs text-muted">{t('title', { n: usage.systems })}</span>
      <ul className="flex flex-col gap-1.5">
        {installs.map((install) => (
          <InstallRow key={`${install.system.id}|${install.version}`} install={install} />
        ))}
      </ul>
    </div>
  )
}

function InstallRow({ install }: { install: Install }) {
  const t = useTranslations('baselines.radar.usage')
  const tEnv = useTranslations('baselines.radar.usage.env')
  const eol = install.eol
  return (
    <li
      className={cn(
        'flex flex-col gap-1.5 rounded-xl bg-background px-3 py-2.5',
        install.flagged && 'bg-st-rejected/[0.06]',
      )}
    >
      <div className="flex items-center gap-2">
        <Link
          href={routes.systems.stack(install.system.id)}
          className="inline-flex min-w-0 items-center gap-1 text-sm font-bold text-link hover:underline"
        >
          <span className="truncate">{install.system.name}</span>
          <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
        </Link>
        <span className="text-xs text-muted">{install.system.division.name}</span>
        <span className="ml-auto font-mono text-xs font-bold">{install.version}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1">
          <Server aria-hidden className="size-3" />
          {t('servers', { n: install.servers })}
        </span>
        <span aria-hidden>·</span>
        <span>{install.environments.map((e) => tEnv(e)).join(' · ')}</span>
        {install.baseline && isBaselineLevel(install.baseline.level) ? (
          <LevelBadge level={install.baseline.level} className="ml-auto" />
        ) : null}
      </div>
      {eol && (eol.state === 'eol' || eol.state === 'soon') ? (
        <span
          className={cn('text-[11px] font-bold', eol.state === 'eol' ? 'text-st-rejected' : 'text-st-needs')}
        >
          {eol.state === 'eol'
            ? t('eol', { cycle: eol.cycle, date: eol.eolFrom ?? '' })
            : t('eolSoon', { cycle: eol.cycle, date: eol.eolFrom ?? '' })}
        </span>
      ) : null}
      {install.vulnerabilities > 0 ? (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-st-rejected">
          <ShieldAlert aria-hidden className="size-3" />
          {t('vulns', { n: install.vulnerabilities })}
        </span>
      ) : null}
    </li>
  )
}
