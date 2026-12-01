import type { Schemas } from '@tig/api-client'
import { BadgeCheck, CalendarClock, EyeOff } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { ApprovalRail } from './approval-rail'
import { GradeBadge, StageBadge } from './detail-badges'
import { ScoreDial } from './score-dial'

/**
 * 영업용 결과 화면(006 FR-041): 상태·등급·준수율·결재 진행·시정 조치 수만. 항목 응답·판정 의견·예외 사유·
 * 시정 조치 내용·증빙·댓글은 응답에 없다.
 */
export async function AssessmentProgressView({ detail }: { detail: Schemas['AssessmentDetailDto'] }) {
  const t = await getTranslations('compliance.detail')
  const open = detail.actionCounts.open
  const total = detail.actionCounts.total
  const closedShare = total > 0 ? ((total - open) / total) * 100 : 0
  return (
    <div className="flex flex-col gap-6 px-4 pt-2 pb-16 sm:px-6 lg:px-8">
      <section
        aria-labelledby="progress-score"
        className="flex flex-col items-center gap-6 rounded-2xl border bg-surface p-6 sm:flex-row sm:items-center"
      >
        <ScoreDial rate={detail.rate} grade={detail.grade} />
        <div className="flex min-w-0 flex-col gap-3">
          <h2 id="progress-score" className="sr-only">
            {t('score')}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-brand">{`${detail.code}@v${detail.versionNo}`}</span>
            <StageBadge stage={detail.stage} />
            <GradeBadge grade={detail.grade} />
            {detail.needsReview ? <NeedsReviewBadge /> : null}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-sm">
            <dt className="text-xs font-bold text-muted">{t('system')}</dt>
            <dd className="font-bold">{detail.system.name}</dd>
            <dt className="text-xs font-bold text-muted">{t('campaign')}</dt>
            <dd className="font-bold">{detail.campaign?.name ?? t('adhoc')}</dd>
            {detail.campaign ? (
              <>
                <dt className="text-xs font-bold text-muted">{t('dueOn')}</dt>
                <dd
                  className={cn(
                    'inline-flex items-center gap-1',
                    detail.overdue && 'font-black text-st-rejected',
                  )}
                >
                  <CalendarClock aria-hidden className="size-3.5" />
                  {formatKstDate(detail.campaign.dueOn)}
                  {detail.overdue ? ` · ${t('overdue')}` : ''}
                </dd>
              </>
            ) : null}
            <dt className="text-xs font-bold text-muted">{t('exceptionCount')}</dt>
            <dd className="font-bold tabular-nums">{detail.exceptionCount}</dd>
          </dl>
        </div>
      </section>

      <section
        aria-labelledby="progress-rail"
        className="flex flex-col gap-5 rounded-2xl border bg-surface p-5"
      >
        <h2 id="progress-rail" className="text-base font-black text-brand">
          {t('rail.title')}
        </h2>
        <ApprovalRail stages={detail.stages} label={t('rail.title')} />
      </section>

      <section
        aria-labelledby="progress-actions"
        className="flex flex-col gap-3 rounded-2xl border bg-surface p-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="progress-actions" className="text-base font-black text-brand">
            {t('actionsTitle')}
          </h2>
          {detail.actionsDone ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-st-accepted/12 px-2.5 py-0.5 text-xs font-black text-st-accepted">
              <BadgeCheck aria-hidden className="size-3.5" />
              {t('actionsDone')}
            </span>
          ) : null}
        </div>
        {total === 0 ? (
          <p className="text-sm text-muted">{t('actionsNone')}</p>
        ) : (
          <>
            <span aria-hidden className="flex h-2 max-w-md overflow-hidden rounded-full bg-surface-2">
              <span className="h-full bg-st-accepted" style={{ width: `${closedShare}%` }} />
            </span>
            <p className="text-sm tabular-nums">{t('actionsCount', { open, total })}</p>
          </>
        )}
      </section>

      <p className="flex items-start gap-3 rounded-2xl border border-dashed p-5 text-sm text-muted">
        <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          <strong className="block text-foreground">{t('progressOnly')}</strong>
          {t('progressOnlyLead')}
        </span>
      </p>
    </div>
  )
}
