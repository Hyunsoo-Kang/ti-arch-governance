'use client'

import { ChevronDown } from 'lucide-react'
import { cn } from '@/shared/lib/cn'

export interface PersonOption {
  id: string
  name: string
  active?: boolean
}

/**
 * 표 안에서 쓰는 작은 담당자 선택(네이티브 select라 키보드·화면 읽기가 그대로 된다).
 * `none`을 주면 맨 위에 "지정 안 함"(값 '')을 둔다.
 */
export function PersonSelect({
  label,
  value,
  options,
  none,
  placeholder,
  disabled,
  invalid,
  inactiveLabel,
  currentName,
  onChange,
  className,
}: {
  label: string
  value: string | null
  options: readonly PersonOption[]
  none?: string
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  inactiveLabel: string
  /** 후보에 없는 지금 값의 이름 */
  currentName?: string | null | undefined
  onChange: (id: string | null) => void
  className?: string
}) {
  // 지금 값이 후보에 없으면(비활성·다른 부문으로 옮김) 그대로 보이게 끼워 둔다
  const known = value === null || options.some((o) => o.id === value)
  return (
    <span className={cn('relative inline-flex w-full min-w-0 items-center', className)}>
      <select
        aria-label={label}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
        className={cn(
          'h-9 w-full min-w-0 appearance-none truncate rounded-full border bg-background pr-8 pl-3.5 text-[13px] font-semibold text-foreground transition-[border-color,box-shadow] outline-none hover:border-muted/60 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-70',
          invalid && 'border-st-needs/70',
          value === null && 'text-muted',
        )}
      >
        {none !== undefined ? <option value="">{none}</option> : null}
        {none === undefined && value === null ? (
          <option value="" disabled>
            {placeholder ?? ''}
          </option>
        ) : null}
        {!known && value ? <option value={value}>{currentName ?? '—'}</option> : null}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.active === false ? `${o.name} (${inactiveLabel})` : o.name}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 size-3.5 text-muted" />
    </span>
  )
}
