import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

/** 설정 묶음: 왼쪽에 번호·제목·설명, 오른쪽에 조절기. 묶음끼리는 얇은 줄로 나눈다 */
export function SettingsSection({
  index,
  icon,
  title,
  hint,
  last = false,
  children,
}: {
  index: string
  icon: ReactNode
  title: string
  hint: string
  last?: boolean
  children: ReactNode
}) {
  return (
    <section
      className={cn(
        'grid gap-4 p-5 sm:p-6 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:gap-10',
        !last && 'border-b',
      )}
    >
      <div className="flex gap-3 lg:flex-col lg:gap-2">
        <span className="flex shrink-0 items-start gap-2 lg:items-center">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-lg bg-primary/10 text-link [&>svg]:size-4"
          >
            {icon}
          </span>
          <span aria-hidden className="hidden font-mono text-[11px] font-bold text-muted lg:inline">
            {index}
          </span>
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-black text-brand">{title}</h2>
          <p className="text-xs leading-relaxed text-muted">{hint}</p>
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}
