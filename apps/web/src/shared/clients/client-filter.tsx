'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { FilterSelect } from '@/shared/ui/filter-select'
import { clientQueries } from './queries'

/**
 * 목록의 고객사 필터(053). 볼 수 있는 고객사(사용 중지 포함)를 부문 이름과 함께 보이고,
 * 부문 필터를 골랐으면 그 부문 고객사만 보인다. 고객사가 하나도 없으면 그리지 않는다
 */
export function ClientFilter({
  value,
  onChange,
  division,
}: {
  value: string | null
  onChange: (clientId: string | null) => void
  division?: string | undefined
}) {
  const t = useTranslations('clients')
  const tl = useTranslations('principles.list')
  const clients = useQuery(clientQueries.list(undefined, true))
  const shown = (clients.data ?? []).filter(
    (c) => !division || division === 'all' || c.division.code === division || c.id === value,
  )
  if ((clients.data ?? []).length === 0) return null
  return (
    <FilterSelect
      label={t('label')}
      value={value ?? 'all'}
      options={[
        { value: 'all', label: tl('all') },
        ...shown.map((c) => ({ value: c.id, label: `${c.name} · ${c.division.name}` })),
      ]}
      onChange={(next) => onChange(next === 'all' ? null : next)}
    />
  )
}
