'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { ApprovalRail as Rail } from '@/shared/review/approval-rail'

type Stage = Schemas['CmpStageProgressDto']

export function ApprovalRail({
  stages,
  label,
  stageAction,
}: {
  stages: Stage[]
  label: string
  stageAction?: (stage: Stage) => ReactNode
}) {
  const t = useTranslations('compliance.detail.rail')
  return (
    <Rail
      stages={stages}
      label={label}
      stageAction={stageAction}
      notRequested={t('notRequested')}
      anyArea={t('anyArea')}
      decisionLabel={(d) => t(`decision.${d}`)}
    />
  )
}
