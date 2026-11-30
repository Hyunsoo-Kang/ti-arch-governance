import type { Schemas } from '@tig/api-client'
import { EyeOff } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { ApprovalRail } from './approval-rail'
import { ResultBadge, ReviewStatusBadge, SEVERITY_TONE } from './review-badges'
import { cn } from '@/shared/lib/cn'

const SEVERITIES = ['high', 'medium', 'low'] as const

/**
 * 영업용 진행 화면(005 FR-031): 상태·결과·결재 진행과 열린 지적사항 수만. 본문·응답·지적 내용·댓글은 응답에 없다(SC-007).
 */
export async function ReviewProgressView({ detail }: { detail: Schemas['ReviewDetailDto'] }) {
  const t = await getTranslations('reviews.detail')
  const tr = await getTranslations('reviews.rail')
  const ts = await getTranslations('reviews.severity')
  const open = detail.findingCounts.open
  return (
    <div className="flex flex-col gap-6 px-4 pt-2 pb-16 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-bold text-brand">{`${detail.code}@v${detail.versionNo}`}</span>
        <ReviewStatusBadge status={detail.status} />
        {detail.result ? <ResultBadge result={detail.result} /> : null}
      </div>
      <section
        aria-labelledby="progress-rail"
        className="flex flex-col gap-5 rounded-2xl border bg-surface p-5"
      >
        <h2 id="progress-rail" className="text-base font-black text-brand">
          {tr('title')}
        </h2>
        <ApprovalRail stages={detail.stages} label={tr('title')} />
      </section>
      <section
        aria-labelledby="progress-findings"
        className="flex flex-col gap-3 rounded-2xl border bg-surface p-5"
      >
        <h2 id="progress-findings" className="text-base font-black text-brand">
          {t('openFindings')}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {SEVERITIES.map((s) => (
            <li
              key={s}
              className={cn('rounded-full px-3 py-1 text-sm font-bold tabular-nums', SEVERITY_TONE[s])}
            >
              {ts(s)} {open[s]}
            </li>
          ))}
        </ul>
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
