'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { FilterSelect } from './filter-select'
import { projectRefOf } from '@/shared/lib/project-ref'
import { sharedQueries } from '@/shared/lib/query/shared-queries'

/** 값: all · none(프로젝트 없음) · `{부문}/{코드}` */
export function ProjectFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslations('projects.filterSelect')
  const list = useQuery(sharedQueries.allProjects())
  const options = [
    { value: 'all', label: t('all') },
    { value: 'none', label: t('none') },
    ...(list.data?.items ?? []).map((p) => ({ value: projectRefOf(p), label: p.name })),
  ]
  if (!options.some((o) => o.value === value)) options.push({ value, label: value })
  return <FilterSelect label={t('label')} value={value} options={options} onChange={onChange} />
}
