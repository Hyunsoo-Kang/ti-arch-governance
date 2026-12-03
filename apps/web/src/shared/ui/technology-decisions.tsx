'use client'

import { useQuery } from '@tanstack/react-query'
import { GitBranch } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'

const MAX = 100

/** 여러 기술의 결정 건수를 한 번에 묻는다. 0건인 기술은 빠진다 */
export function useTechnologyDecisionCounts(technologyIds: readonly string[]): Record<string, number> {
  const ids = [...new Set(technologyIds)].sort().slice(0, MAX)
  const counts = useQuery({
    queryKey: ['technology-decision-counts', ids],
    enabled: ids.length > 0,
    staleTime: 60_000,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/adrs/technology-decision-counts', { params: { query: { ids: ids.join(',') } } }),
      ),
  })
  return counts.data ?? {}
}

export function TechnologyDecisionsLink({
  technology,
  count,
  className,
}: {
  technology: { id: string; name: string }
  count: number | undefined
  className?: string
}) {
  const t = useTranslations('adrs.detail')
  if (!count) return null
  const href = `/adrs?technologyId=${technology.id}&technologyName=${encodeURIComponent(technology.name)}&includeRetired=true`
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex w-fit items-center gap-1 text-xs font-bold text-link underline-offset-4 hover:underline',
        className,
      )}
    >
      <GitBranch aria-hidden className="size-3.5" />
      {t('technologyDecisions', { count })}
    </Link>
  )
}
