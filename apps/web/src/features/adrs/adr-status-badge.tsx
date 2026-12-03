import type { Schemas } from '@tig/api-client'
import { GitBranch, Lightbulb } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, type BadgeTone } from '@/shared/ui/badge'
import { STATUS_ICON } from '@/shared/ui/status-badge'

type AdrDisplayStatus = Schemas['AdrSummaryDto']['status']

const META: Record<AdrDisplayStatus, BadgeTone> = {
  ...STATUS_ICON,
  proposal: { icon: Lightbulb, tone: 'text-st-waiver' },
  superseded_by: { icon: GitBranch, tone: 'text-st-superseded' },
}

export function AdrStatusBadge({
  status,
  supersededBy,
  className,
}: {
  status: AdrDisplayStatus
  supersededBy?: string | null
  className?: string
}) {
  const t = useTranslations('adrs.status')
  return (
    <Badge {...META[status]} className={className}>
      {t(status)}
      {supersededBy ? <span className="font-mono">→ {supersededBy}</span> : null}
    </Badge>
  )
}
