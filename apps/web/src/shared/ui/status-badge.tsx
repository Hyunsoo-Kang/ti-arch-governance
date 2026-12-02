import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  GitBranch,
  Pencil,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export type VersionStatus =
  'draft' | 'in_review' | 'approved' | 'rejected' | 'waived' | 'superseded' | 'deprecated'

/** 상태별 아이콘·글자색(배지 없이 아이콘+글자로 쓸 때도 같은 조합) */
export const STATUS_ICON: Record<VersionStatus, { icon: LucideIcon; tone: string }> = {
  draft: { icon: Pencil, tone: 'text-st-draft' },
  in_review: { icon: Clock, tone: 'text-st-review' },
  approved: { icon: CheckCircle2, tone: 'text-st-accepted' },
  rejected: { icon: XCircle, tone: 'text-st-rejected' },
  waived: { icon: ShieldCheck, tone: 'text-st-waiver' },
  superseded: { icon: GitBranch, tone: 'text-st-superseded' },
  deprecated: { icon: Archive, tone: 'text-st-deprecated' },
}

const badge =
  'inline-flex items-center gap-1 rounded-full border border-current/30 px-2 py-0.5 text-xs font-medium'

export function StatusBadge({ status, className }: { status: VersionStatus; className?: string }) {
  const t = useTranslations('status')
  const { icon: Icon, tone } = STATUS_ICON[status]
  return (
    <span className={cn(badge, tone, className)}>
      <Icon aria-hidden className="size-3.5" />
      {t(status)}
    </span>
  )
}

export function NeedsReviewBadge({ className }: { className?: string }) {
  const t = useTranslations('status')
  return (
    <span className={cn(badge, 'text-st-needs', className)}>
      <AlertTriangle aria-hidden className="size-3.5" />
      {t('needs_review')}
    </span>
  )
}
