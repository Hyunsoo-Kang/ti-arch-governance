'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { ApprovalRail as Rail, StageDots as Dots } from '@/shared/review/approval-rail'

type Stage = Schemas['StageProgressDto']

export function StageDots({ stages }: { stages: Stage[] }) {
  const t = useTranslations('reviews.stage')
  return <Dots stages={stages} summary={(n, total) => t('of', { n, total })} />
}

export function ApprovalRail({
  stages,
  label,
  stageAction,
}: {
  stages: Stage[]
  label: string
  stageAction?: (stage: Stage) => ReactNode
}) {
  const t = useTranslations('reviews.stage')
  const ta = useTranslations('reviews.rail')
  return (
    <Rail
      stages={stages}
      label={label}
      stageAction={stageAction}
      notRequested={ta('notRequested')}
      anyArea={t('anyArea')}
      decisionLabel={(d) => t(d)}
    />
  )
}
