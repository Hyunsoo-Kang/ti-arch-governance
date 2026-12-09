'use client'

import { BriefcaseBusiness, Building2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

/** 적용 범위 배지: 전사 공통·부문·고객사(053). 원칙·기준선 목록과 카탈로그가 같이 쓴다 */
export function ScopeChips({
  scope,
  names,
  max = 2,
}: {
  scope: { kind: 'common' | 'divisions' | 'clients'; codes?: string[]; ids?: string[] }
  /** 부문 코드·고객사 id → 이름(useScopeNames) */
  names: Record<string, string>
  max?: number
}) {
  const t = useTranslations('common.scope')
  const chip =
    'inline-flex h-6 items-center gap-1 rounded-full bg-surface-2/70 px-2 text-xs font-medium text-foreground/85'
  if (scope.kind === 'common')
    return (
      <span className="flex flex-wrap gap-1">
        <span className={chip}>
          <Building2 aria-hidden strokeWidth={1.75} className="size-3.5 text-muted" />
          {t('common')}
        </span>
      </span>
    )
  // 고객사 범위(053)는 고객사 이름으로, 이름을 모르면 고객사 부문으로 보인다
  const clientIds = scope.kind === 'clients' ? (scope.ids ?? []).filter((id) => names[id]) : []
  const keys = clientIds.length > 0 ? clientIds : (scope.codes ?? [])
  const shown = keys.slice(0, max)
  const rest = keys.slice(max)
  return (
    <span className="flex flex-wrap gap-1">
      {shown.map((key) => (
        <span key={key} className={chip}>
          {scope.kind === 'clients' ? (
            <BriefcaseBusiness aria-hidden strokeWidth={1.75} className="size-3.5 text-muted" />
          ) : null}
          {names[key] ?? key}
        </span>
      ))}
      {rest.length > 0 ? (
        <span className={cn(chip, 'text-muted')} title={rest.map((c) => names[c] ?? c).join(', ')}>
          {t('more', { count: rest.length })}
        </span>
      ) : null}
    </span>
  )
}
