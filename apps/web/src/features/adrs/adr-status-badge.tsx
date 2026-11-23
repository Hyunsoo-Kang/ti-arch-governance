import {
  Archive,
  CheckCircle2,
  Clock,
  GitBranch,
  Lightbulb,
  type LucideIcon,
  Pencil,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export type AdrDisplayStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'waived'
  | 'superseded'
  | 'deprecated'
  | 'proposal'
  | 'superseded_by'

const META: Record<AdrDisplayStatus, { icon: LucideIcon; tone: string }> = {
  draft: { icon: Pencil, tone: 'text-st-draft' },
  in_review: { icon: Clock, tone: 'text-st-review' },
  approved: { icon: CheckCircle2, tone: 'text-st-accepted' },
  rejected: { icon: XCircle, tone: 'text-st-rejected' },
  waived: { icon: ShieldCheck, tone: 'text-st-waiver' },
  superseded: { icon: GitBranch, tone: 'text-st-superseded' },
  deprecated: { icon: Archive, tone: 'text-st-deprecated' },
  proposal: { icon: Lightbulb, tone: 'text-st-waiver' },
  superseded_by: { icon: GitBranch, tone: 'text-st-superseded' },
}

/** ADR 상태(제안·대체됨 포함). 색만으로 구분하지 않게 아이콘·글자를 함께 쓴다 */
export function AdrStatusBadge({
  status,
  supersededBy,
  className,
}: {
  status: string
  supersededBy?: string | null
  className?: string
}) {
  const t = useTranslations('adrs.status')
  const key = (status in META ? status : 'draft') as AdrDisplayStatus
  const { icon: Icon, tone } = META[key]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-current/30 px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tone,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {t(key)}
      {supersededBy ? <span className="font-mono">→ {supersededBy}</span> : null}
    </span>
  )
}
