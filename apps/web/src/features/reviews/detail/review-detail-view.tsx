import type { Schemas } from '@tig/api-client'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { routes } from '@/shared/lib/routes'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
import { Citation } from '@/shared/ui/citation'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { FindingsPanel } from '../findings/findings-panel'
import { ResultBadge, ReviewStatusBadge } from '../review-badges'
import { ReviewApproval } from '../review-approval'
import { ChecklistReadout } from './checklist-readout'
import { ReferenceBoxes } from './reference-boxes'
import { ReviewSidebar } from './review-sidebar'

type Detail = Schemas['ReviewDetailDto']
type Version = Schemas['ReviewVersionDto']

interface CommentSlot {
  code: string
  versionNo: number
  canWrite: boolean
  anchorAllLabel: string
  anchors: { value: string; label: string }[]
}

/** `version`은 보여 줄 버전(상세 = 승인본 또는 최신, `/v/{n}` = 그 버전) */
export async function ReviewDetailView({
  detail,
  version,
  meId,
  comments,
}: {
  detail: Detail
  version: Version
  meId: string
  /** 페이지가 `CommentThread`를 넘긴다(feature 간 import 금지) */
  comments: (props: CommentSlot) => ReactNode
}) {
  const t = await getTranslations('reviews.detail')
  const citation = `${version.code}@v${version.versionNo}`
  const latest = detail.versions?.at(-1)
  const isLatest = latest?.versionNo === version.versionNo

  return (
    <div className="grid gap-8 px-4 pt-2 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8">
      <article className="flex min-w-0 flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Citation citation={citation} copyText={`${citation} ${version.title}`} />
            <ReviewStatusBadge status={version.status} />
            {isLatest || version.status === 'approved' ? (
              detail.result ? (
                <ResultBadge result={detail.result} />
              ) : null
            ) : null}
            {version.needsReviewSince ? <NeedsReviewBadge /> : null}
          </div>
          {latest && !isLatest ? (
            <p
              role="status"
              className="rounded-xl border border-st-review/40 bg-st-review/6 px-4 py-2.5 text-sm"
            >
              {t('newerVersion', { versionNo: latest.versionNo })}{' '}
              <Link
                href={routes.reviews.version(detail.code, latest.versionNo)}
                className="font-bold text-link underline-offset-4 hover:underline"
              >
                {t('openVersion', { versionNo: latest.versionNo })}
              </Link>
            </p>
          ) : null}
          {version.needsReviewSince ? (
            <NeedsReviewPanel
              area="reviews"
              code={version.code}
              versionNo={version.versionNo}
              causes={version.needsReviewCauses}
              canClear={detail.permissions?.clearNeedsReview ?? false}
            />
          ) : null}
        </div>

        {isLatest ? <ReviewApproval detail={detail} /> : null}

        <section aria-labelledby="summary-title">
          <h2 id="summary-title" className="text-base font-black text-brand">
            {t('summary')}
          </h2>
          {version.body.summary.trim() ? (
            <Markdown source={version.body.summary} className="mt-2" />
          ) : (
            <p className="mt-2 text-sm text-muted">{t('none')}</p>
          )}
        </section>

        <ReferenceBoxes version={version} />

        <ChecklistReadout version={version} />

        {isLatest || version.status === 'approved' ? (
          <FindingsPanel
            code={detail.code}
            systemId={detail.system.id}
            ownerId={detail.owner?.id ?? ''}
            meId={meId}
            reviewerIds={detail.stages.flatMap((s) => (s.reviewer ? [s.reviewer.id] : []))}
            canAdd={detail.permissions?.addFinding ?? false}
            items={version.checklist.items}
            technologies={version.technologies}
          />
        ) : null}

        {comments({
          code: detail.code,
          versionNo: version.versionNo,
          canWrite: isLatest && (detail.permissions?.comment ?? false),
          anchorAllLabel: t('wholeReview'),
          anchors: version.checklist.items.map((item) => ({
            value: `item:${item.no}`,
            label: `#${item.no} ${item.question}`,
          })),
        })}
      </article>

      <ReviewSidebar detail={detail} versionNo={version.versionNo} />
    </div>
  )
}
