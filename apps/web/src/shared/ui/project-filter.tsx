'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { FilterSelect } from './filter-select'

/** ADR·리뷰 목록의 프로젝트 필터(007 FR-031). 값: all · none(프로젝트 없음) · `{부문}/{코드}` */
export function ProjectFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslations('projects.filterSelect')
  const list = useQuery({
    queryKey: ['project-options-all'],
    staleTime: 60_000,
    queryFn: () => unwrap(api.GET('/api/v1/projects', { params: { query: { limit: 100 } } })),
  })
  const options = [
    { value: 'all', label: t('all') },
    { value: 'none', label: t('none') },
    ...(list.data?.items ?? []).map((p) => ({ value: `${p.division}/${p.code}`, label: p.name })),
  ]
  if (!options.some((o) => o.value === value)) options.push({ value, label: value })
  return <FilterSelect label={t('label')} value={value} options={options} onChange={onChange} />
}
