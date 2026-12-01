'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { SpringDropdown } from './motion/spring-dropdown'

const NONE = '__none__'

/**
 * 프로젝트 고르기(007 FR-031). 산출물 부문의 진행 중 프로젝트만 보이고 "프로젝트 없음"을 고를 수 있다.
 * 값은 `{부문}/{코드}` 또는 null. 이미 고른 종료 프로젝트는 그대로 보여 준다.
 */
export function ProjectSelect({
  divisions,
  systemId,
  value,
  onChange,
  disabled,
  size,
}: {
  /** 이 부문들의 프로젝트만. 주지 않으면 볼 수 있는 전부 */
  divisions?: readonly string[]
  /** 이 시스템이 관련 시스템인 프로젝트를 앞에 둔다 */
  systemId?: string | undefined
  value: string | null
  onChange: (value: string | null) => void
  disabled?: boolean
  size?: 'md' | 'sm'
}) {
  const t = useTranslations('projects.select')
  const list = useQuery({
    queryKey: ['project-options'],
    staleTime: 60_000,
    queryFn: () =>
      unwrap(api.GET('/api/v1/projects', { params: { query: { status: 'active', limit: 100 } } })),
  })
  const related = (p: { systems: { id: string }[] }) =>
    systemId && p.systems.some((s) => s.id === systemId) ? 0 : 1
  const options = (list.data?.items ?? [])
    .filter((p) => !divisions || divisions.includes(p.division))
    .sort((a, b) => related(a) - related(b))
    .map((p) => ({ value: `${p.division}/${p.code}`, label: p.name, hint: `${p.divisionName} / ${p.code}` }))
  if (value && !options.some((o) => o.value === value)) options.unshift({ value, label: value, hint: '' })
  return (
    <SpringDropdown
      label={t('label')}
      placeholder={list.isPending ? t('loading') : t('placeholder')}
      value={value ?? NONE}
      disabled={disabled}
      size={size}
      maxRows={6}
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
  )
}
