import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

export type BadgeTone = { icon: LucideIcon; tone: string }

const VARIANT = {
  outline: 'border border-current/30 font-medium',
  soft: 'font-bold',
} as const

export function Badge({
  icon: Icon,
  tone,
  variant = 'outline',
  className,
  children,
}: {
  icon?: LucideIcon | undefined
  tone?: string | undefined
  variant?: keyof typeof VARIANT
  className?: string | undefined
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs whitespace-nowrap',
        VARIANT[variant],
        tone,
        className,
      )}
    >
      {Icon ? <Icon aria-hidden className="size-3.5" /> : null}
      {children}
    </span>
  )
}
