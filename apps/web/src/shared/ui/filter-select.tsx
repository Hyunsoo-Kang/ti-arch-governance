'use client'

import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

export function FilterSelect<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: V
  options: readonly { value: V; label: string }[]
  onChange: (value: V) => void
}) {
  return (
    <SpringDropdown
      size="sm"
      label={label}
      placeholder=""
      value={value}
      options={options}
      onChange={onChange}
    />
  )
}
