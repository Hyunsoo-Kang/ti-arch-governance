import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  GitBranch,
  Pencil,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, type BadgeTone } from './badge'

export type VersionStatus =
  'draft' | 'in_review' | 'approved' | 'rejected' | 'waived' | 'superseded' | 'deprecated'

export const STATUS_ICON: Record<VersionStatus, BadgeTone> = {
  draft: { icon: Pencil, tone: 'text-st-draft' },
  in_review: { icon: Clock, tone: 'text-st-review' },
  approved: { icon: CheckCircle2, tone: 'text-st-accepted' },
  rejected: { icon: XCircle, tone: 'text-st-rejected' },
  waived: { icon: ShieldCheck, tone: 'text-st-waiver' },
  superseded: { icon: GitBranch, tone: 'text-st-superseded' },
  deprecated: { icon: Archive, tone: 'text-st-deprecated' },
}

export function StatusBadge({ status, className }: { status: VersionStatus; className?: string }) {
  const t = useTranslations('status')
  return (
    <Badge {...STATUS_ICON[status]} className={className}>
      {t(status)}
    </Badge>
  )
}

export function NeedsReviewBadge({ className }: { className?: string }) {
  const t = useTranslations('status')
  return (
    <Badge icon={AlertTriangle} tone="text-st-needs" className={className}>
      {t('needs_review')}
    </Badge>
  )
}
