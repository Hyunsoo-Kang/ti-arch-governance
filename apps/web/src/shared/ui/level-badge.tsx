import type { Schemas } from '@tig/api-client'
import { Ban, CheckCircle2, CircleCheck, FlaskConical, Hourglass, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Badge } from '@/shared/ui/badge'

export type BaselineLevel = Schemas['BaselineLevel']

export const LEVELS = [
  'standard',
  'allowed',
  'assess',
  'sunset',
  'prohibited',
] as const satisfies readonly BaselineLevel[]

export const isBaselineLevel = (value: string | null | undefined): value is BaselineLevel =>
  LEVELS.some((level) => level === value)

/** 채택 수준은 색만으로 구분하지 않는다: 아이콘 + 글자 + 색 */
export const LEVEL_META: Record<
  BaselineLevel,
  { icon: LucideIcon; tone: string; tint: string; bar: string }
> = {
  standard: {
    icon: CheckCircle2,
    tone: 'text-st-accepted',
    tint: 'bg-st-accepted/10',
    bar: 'bg-st-accepted',
  },
  allowed: { icon: CircleCheck, tone: 'text-st-review', tint: 'bg-st-review/10', bar: 'bg-st-review' },
  assess: { icon: FlaskConical, tone: 'text-st-waiver', tint: 'bg-st-waiver/10', bar: 'bg-st-waiver' },
  sunset: { icon: Hourglass, tone: 'text-st-needs', tint: 'bg-st-needs/12', bar: 'bg-st-needs' },
  prohibited: { icon: Ban, tone: 'text-st-rejected', tint: 'bg-st-rejected/10', bar: 'bg-st-rejected' },
}

export function LevelBadge({ level, className }: { level: BaselineLevel; className?: string }) {
  const t = useTranslations('baselines.levels')
  const { icon, tone } = LEVEL_META[level]
  return (
    <Badge icon={icon} tone={tone} className={className}>
      {t(level)}
    </Badge>
  )
}

/** 수준을 문자열로 받는 응답(ADR 근거·예외 등)용: 아는 수준이면 이름과 색, 모르면 받은 값을 그대로. */
export function LevelText({ level, className }: { level: string; className?: string }) {
  const t = useTranslations('baselines.levels')
  return (
    <span className={cn('font-bold', isBaselineLevel(level) && LEVEL_META[level].tone, className)}>
      {isBaselineLevel(level) ? t(level) : level}
    </span>
  )
}
