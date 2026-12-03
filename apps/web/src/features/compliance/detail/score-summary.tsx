import type { Schemas } from '@tig/api-client'
import { BadgeCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { GradeBadge, StageBadge } from './detail-badges'
import { AssessmentCitation } from './citation-copy'
import { CountsBar } from './readiness-panel'
import { ScoreDial } from './score-dial'

export async function ScoreSummary({
  detail,
  version,
  approvedLike,
}: {
  detail: Schemas['AssessmentDetailDto']
  version: Schemas['AssessmentVersionDto']
  approvedLike: boolean
}) {
  const t = await getTranslations('compliance.detail')
  const score = version.score
  return (
    <section
      aria-labelledby="cmp-score-title"
      className="relative flex flex-col gap-6 overflow-hidden rounded-2xl border bg-surface p-6 sm:flex-row sm:items-center"
    >
      <h2 id="cmp-score-title" className="sr-only">
        {t('score')}
      </h2>
      <ScoreDial rate={score.rate} grade={score.grade} passThreshold={score.passThreshold} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <AssessmentCitation code={version.code} versionNo={version.versionNo} title={version.title} />
          <StageBadge stage={version.status} />
          <GradeBadge grade={score.grade} />
          {version.needsReviewSince ? <NeedsReviewBadge /> : null}
          {detail.actionsDone ? (
            <a
              href="#actions"
              className="inline-flex items-center gap-1 rounded-full bg-st-accepted/12 px-2 py-0.5 text-xs font-black text-st-accepted"
            >
              <BadgeCheck aria-hidden className="size-3.5" />
              {t('actionsDone')}
            </a>
          ) : null}
        </div>
        <p className="text-sm leading-relaxed text-muted">
          {approvedLike ? t('scoreApproved') : score.rate === null ? t('scoreNone') : t('scorePreview')}
          {detail.exceptionCount > 0 && approvedLike
            ? ` ${t('exceptionsIncluded', { n: detail.exceptionCount })}`
            : ''}
        </p>
        <CountsBar counts={score.counts} />
      </div>
    </section>
  )
}
