import { cn } from '@/shared/lib/cn'

export function UserStatusBadge({ status, label }: { status: 'active' | 'inactive'; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-current/30 px-2 py-0.5 text-xs font-medium',
        status === 'active' ? 'text-st-accepted' : 'text-st-deprecated',
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}
