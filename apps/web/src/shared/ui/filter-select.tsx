'use client'

import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

/** 목록 툴바용 필터. 회원가입과 같은 표준 드롭다운(SpringDropdown)의 작은 크기다. */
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
