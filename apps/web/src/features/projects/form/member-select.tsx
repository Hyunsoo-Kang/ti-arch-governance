'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { QueryError } from '@/shared/ui/query-error'
import { type MemberRole, useMemberCandidates } from '../queries'
import type { MemberRef } from './project-draft'

const NONE = '__none__'

/** 리드 아키텍트·PM 고르기(012 FR-002): 그 부문 후보에서 고르거나 지정하지 않는다 */
export function MemberSelect({
  label,
  role,
  division,
  value,
  onChange,
}: {
  label: string
  role: MemberRole
  division: Schemas['DivisionCode'] | undefined
  value: MemberRef
  onChange: (value: MemberRef) => void
}) {
  const t = useTranslations('projects.form')
  const candidates = useMemberCandidates(division, role)
  const options = (candidates.data ?? []).map((u) => ({
    value: u.id,
    label: u.name,
    adornment: <span className="ml-auto text-[11px] text-muted">{u.team}</span>,
  }))
  if (value && !options.some((o) => o.value === value.id))
    options.unshift({ value: value.id, label: value.name, adornment: <span /> })
  return (
    <div className="flex flex-col gap-1">
      <SpringDropdown
        label={label}
        placeholder={division ? t('memberPlaceholder') : t('divisionFirst')}
        disabled={division === undefined}
        value={value?.id ?? NONE}
        maxRows={6}
        options={[{ value: NONE, label: t('memberNone') }, ...options]}
        onChange={(id) => {
          if (id === NONE) {
            onChange(null)
            return
          }
          const picked = options.find((o) => o.value === id)
          onChange(picked ? { id, name: picked.label } : null)
        }}
      />
      <QueryError query={candidates} compact />
    </div>
  )
}
