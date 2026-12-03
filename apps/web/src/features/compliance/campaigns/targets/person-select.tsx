'use client'

import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

interface PersonOption {
  id: string
  name: string
  active?: boolean
}

/** "지정 안 함"은 빈 문자열 */
const NONE = ''

/** 라벨은 열 제목이 대신하므로 화면 읽기에만 남긴다 */
export function PersonSelect({
  label,
  value,
  options,
  none,
  placeholder,
  disabled,
  inactiveLabel,
  currentName,
  onChange,
}: {
  label: string
  value: string | null
  options: readonly PersonOption[]
  none?: string
  placeholder?: string
  disabled?: boolean
  inactiveLabel: string
  currentName?: string | null | undefined
  onChange: (id: string | null) => void
}) {
  // 지금 값이 후보에 없으면(비활성·다른 부문으로 옮김) 그대로 보이게 끼워 둔다
  const known = value === null || options.some((o) => o.id === value)
  const items = [
    ...(none !== undefined ? [{ value: NONE, label: none }] : []),
    ...(!known && value ? [{ value, label: currentName ?? '—' }] : []),
    ...options.map((o) => ({
      value: o.id,
      label: o.active === false ? `${o.name} (${inactiveLabel})` : o.name,
    })),
  ]
  return (
    <SpringDropdown
      size="sm"
      hideLabel
      maxRows={8}
      label={label}
      placeholder={placeholder ?? ''}
      options={items}
      value={value ?? (none !== undefined ? NONE : undefined)}
      disabled={disabled}
      onChange={(next) => onChange(next === NONE ? null : next)}
    />
  )
}
