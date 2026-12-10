'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { SpringDropdown } from './motion/spring-dropdown'
import { projectRefOf } from '@/shared/lib/project-ref'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { QueryError } from '@/shared/ui/query-error'

const NONE = '__none__'

/** 산출물 부문의 진행 중 프로젝트만 보이고, 이미 고른 종료 프로젝트는 그대로 보여 준다. 값은 `{부문}/{코드}` 또는 null */
export function ProjectSelect({
  divisions,
  systemId,
  clientIds,
  value,
  onChange,
  disabled,
  size,
}: {
  /** 이 부문들의 프로젝트만. 주지 않으면 볼 수 있는 전부 */
  divisions?: readonly string[]
  /** 이 시스템이 관련 시스템인 프로젝트를 앞에 둔다 */
  systemId?: string | undefined
  /** 067 이 고객사들의 프로젝트만(고객사 범위 원칙) */
  clientIds?: readonly string[] | undefined
  value: string | null
  onChange: (value: string | null) => void
  disabled?: boolean
  size?: 'md' | 'sm'
}) {
  const t = useTranslations('projects.select')
  const list = useQuery(sharedQueries.activeProjects())
  const related = (p: { systems: { id: string }[] }) =>
    systemId && p.systems.some((s) => s.id === systemId) ? 0 : 1
  const options = (list.data?.items ?? [])
    .filter((p) => !divisions || divisions.includes(p.division))
    .filter((p) => !clientIds || (p.client !== null && clientIds.includes(p.client.id)))
    .sort((a, b) => related(a) - related(b))
    .map((p) => ({ value: projectRefOf(p), label: p.name, hint: `${p.divisionName} / ${p.code}` }))
  if (value && !options.some((o) => o.value === value)) options.unshift({ value, label: value, hint: '' })
  return (
    <div className="flex flex-col gap-1">
      <SpringDropdown
        label={t('label')}
        placeholder={list.isPending ? t('loading') : t('placeholder')}
        value={value ?? NONE}
        disabled={disabled}
        size={size}
        options={[
          { value: NONE, label: t('none') },
          ...options.map((o) => ({
            value: o.value,
            label: o.label,
            adornment: <span className="ml-auto font-mono text-[11px] text-muted">{o.hint}</span>,
          })),
        ]}
        onChange={(next) => onChange(next === NONE ? null : next)}
      />
      <QueryError query={list} compact />
    </div>
  )
}
