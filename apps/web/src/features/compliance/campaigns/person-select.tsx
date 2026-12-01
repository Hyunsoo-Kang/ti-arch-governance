'use client'

import { SpringDropdown } from '@/shared/ui/motion/spring-dropdown'

export interface PersonOption {
  id: string
  name: string
  active?: boolean
}

/** 선택지 값: 사람 id, "지정 안 함"은 빈 문자열 */
const NONE = ''

/**
 * 표 안에서 쓰는 작은 담당자 선택. 앱 공통 드롭다운(SpringDropdown, sm)을 쓴다. 라벨은 열 제목이 대신하므로
 * 화면 읽기에만 남긴다. 평가 담당이 빠진 행은 아래 고정 막대가 알린다. `none`을 주면 맨 위에 "지정 안 함"을 둔다. 사람이 많으면 8줄 높이로 스크롤한다.
 */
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
  /** 후보에 없는 지금 값의 이름 */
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
