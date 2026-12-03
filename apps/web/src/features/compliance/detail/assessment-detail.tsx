import type { Schemas } from '@tig/api-client'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { routes } from '@/shared/lib/routes'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
import { ActionsPanel } from './actions-panel'
import { AssessmentApproval } from './decision-panel'
import { ItemList, Legend } from './item-list'
import { MetaPanel } from './meta-panel'
import { ReadinessPanel } from './readiness-panel'
import { RefsSection } from './refs-section'
import { ScoreSummary } from './score-summary'
import { VersionHistory } from './version-history'

export { AssessmentHeroActions } from './hero-actions'

type Detail = Schemas['AssessmentDetailDto']
type Version = Schemas['AssessmentVersionDto']

/** features 경계: 페이지가 `CommentThread`를 넘긴다 */
interface AssessmentCommentSlot {
  code: string
  versionNo: number
  canWrite: boolean
  anchorAllLabel: string
  anchors: { value: string; label: string }[]
}

/** `latest`는 보이는 버전이 최신이 아닐 때의 최신 버전(시정 조치 관련 항목 후보를 그 판정에서 고른다) */
export async function AssessmentDetailView({
  detail,
  version,
  latest,
  meId,
  primary,
  comments,
}: {
  detail: Detail
  version: Version
  latest?: Version | undefined
  meId: string
  /** 상세 기본 주소면 결재 구역은 최신 버전 기준으로 늘 보인다 */
  primary: boolean
  comments: (props: AssessmentCommentSlot) => ReactNode
}) {
  const t = await getTranslations('compliance.detail')
  const p = detail.permissions
  const latestNo = detail.latestVersionNo ?? detail.versions?.at(-1)?.versionNo ?? version.versionNo
  const isLatest = latestNo === version.versionNo
  const approvedLike = version.status === 'approved' || version.status === 'waived'
  const templateItems = version.items.filter((i) => i.kind === 'template')
  const baselineItems = version.items.filter((i) => i.kind === 'baseline')
  const source = latest ?? version
  const actionItems = source.items
    .filter((i) => i.judgment.value === 'noncompliant')
    .map((i) => ({ key: i.key, question: i.question }))
  const questions = Object.fromEntries(version.items.map((i) => [i.key, i.question]))
  const reviewerIds = detail.stages.flatMap((s) => (s.reviewer ? [s.reviewer.id] : []))

  return (
    <div className="grid gap-8 px-4 pt-2 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8">
      <article className="flex min-w-0 flex-col gap-8">
        <ScoreSummary detail={detail} version={version} approvedLike={approvedLike} />

        {latestNo !== version.versionNo ? (
          <p
            role="status"
            className="-mt-4 rounded-xl border border-st-review/40 bg-st-review/6 px-4 py-2.5 text-sm"
          >
            {t('newerVersion', { versionNo: latestNo })}{' '}
            <Link
              href={routes.compliance.version(detail.code, latestNo)}
              className="font-bold text-link underline-offset-4 hover:underline"
            >
              {t('openVersion', { versionNo: latestNo })}
            </Link>
          </p>
        ) : null}

        {version.needsReviewSince ? (
          <NeedsReviewPanel
            area="compliance"
            code={version.code}
            versionNo={version.versionNo}
            causes={version.needsReviewCauses}
            canClear={p?.clearNeedsReview ?? false}
          />
        ) : null}

        {primary || isLatest ? <AssessmentApproval detail={detail} /> : null}

        {(primary || isLatest) && p?.request ? (
          <ReadinessPanel
            code={detail.code}
            versionNo={latestNo}
            etag={isLatest ? version.etag : undefined}
          />
        ) : null}

        <section aria-labelledby="cmp-items-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="cmp-items-title" className="text-base font-black text-brand">
                {t('items')}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {t('template', { name: version.template.name, versionNo: version.template.versionNo })}
              </p>
            </div>
            <Legend />
          </div>
          <ItemList items={templateItems} code={version.code} versionNo={version.versionNo} />
        </section>

        <section aria-labelledby="cmp-baseline-title" className="flex flex-col gap-4">
          <div>
            <h2 id="cmp-baseline-title" className="text-base font-black text-brand">
              {t('baselineItems')}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{t('baselineLead')}</p>
          </div>
          {baselineItems.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-4 text-sm text-muted">{t('baselineNone')}</p>
          ) : (
            <ItemList items={baselineItems} code={version.code} versionNo={version.versionNo} />
          )}
        </section>

        <RefsSection detail={detail} version={version} />

        {isLatest || approvedLike || primary ? (
          <ActionsPanel
            code={detail.code}
            systemId={detail.system.id}
            versionNo={version.versionNo}
            meId={meId}
            assessorId={detail.assessor?.id ?? ''}
            reviewerIds={reviewerIds}
            canAdd={p?.addAction ?? false}
            items={actionItems}
            questions={questions}
            initialDone={detail.actionsDone}
          />
        ) : null}

        {comments({
          code: detail.code,
          versionNo: version.versionNo,
          canWrite: isLatest,
          anchorAllLabel: t('wholeAssessment'),
          anchors: version.items.map((item) => ({
            value: `item:${item.key}`,
            label: `${item.key} ${item.question}`,
          })),
        })}
      </article>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <MetaPanel detail={detail} version={version} />

        <VersionHistory detail={detail} version={version} />
      </aside>
    </div>
  )
}
