import { cn } from '@/shared/lib/cn'

const TONES = {
  surface: { active: 'border-current/30 text-st-accepted', inactive: 'border-current/30 text-st-deprecated' },
  image: {
    active: 'border-emerald-300/40 bg-emerald-400/15 text-emerald-100 backdrop-blur',
    inactive: 'border-white/30 bg-white/10 text-white/80 backdrop-blur',
  },
} as const

export function UserStatusBadge({
  status,
  label,
  tone = 'surface',
}: {
  status: 'active' | 'inactive'
  label: string
  tone?: keyof typeof TONES
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium',
        tone === 'image' ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-xs',
        TONES[tone][status],
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-1.5 rounded-full',
          tone === 'image' && status === 'active'
            ? 'bg-emerald-300 shadow-[0_0_8px_rgb(110_231_183)]'
            : 'bg-current',
        )}
      />
      {label}
    </span>
  )
}
