import { Ban, CheckCircle2, CircleCheck, FlaskConical, Hourglass, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export const LEVELS = ['standard', 'allowed', 'assess', 'sunset', 'prohibited'] as const
export type Level = (typeof LEVELS)[number]

/** 채택 수준은 색만으로 구분하지 않는다(FR-004): 아이콘 + 글자 + 색 */
export const LEVEL_META: Record<Level, { icon: LucideIcon; tone: string; tile: string; bar: string }> = {
  standard: {
    icon: CheckCircle2,
    tone: 'text-st-accepted',
    tile: 'bg-st-accepted/10',
    bar: 'bg-st-accepted',
  },
  allowed: { icon: CircleCheck, tone: 'text-st-review', tile: 'bg-st-review/10', bar: 'bg-st-review' },
  assess: { icon: FlaskConical, tone: 'text-st-waiver', tile: 'bg-st-waiver/10', bar: 'bg-st-waiver' },
  sunset: { icon: Hourglass, tone: 'text-st-needs', tile: 'bg-st-needs/12', bar: 'bg-st-needs' },
  prohibited: { icon: Ban, tone: 'text-st-rejected', tile: 'bg-st-rejected/10', bar: 'bg-st-rejected' },
}

export function LevelBadge({ level, className }: { level: Level; className?: string }) {
  const t = useTranslations('baselines.levels')
  const { icon: Icon, tone } = LEVEL_META[level]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-current/30 px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tone,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t(level)}
    </span>
  )
}
