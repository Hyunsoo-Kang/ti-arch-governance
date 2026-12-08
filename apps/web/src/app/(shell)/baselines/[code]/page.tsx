import { notFound } from 'next/navigation'
import { CopyAsDraftButton, SourceNotice } from '@/shared/review/copy-as-draft'
import { principleOptions } from '../../principles/principle-options'
import { heroButtonClass } from '@/shared/ui/button'
import { getTranslations } from 'next-intl/server'
import { AdminHeading } from '../../admin/admin-heading'
import { ItemsSection, LineageSection, OverviewSection } from '@/features/baselines/detail/body-sections'
import { BaselineDetailHeader } from '@/features/baselines/detail/detail-header'
import { BaselineHeroActions } from '@/features/baselines/detail/hero-actions'
import { VersionHistoryPanel } from '@/shared/review/record-panels'
import { requestedVersionNo } from '@/shared/review/record-view'
import { scopeLabelOf } from '@/shared/lib/divisions'
import { BaselineLinksPanel, BaselineMetadataPanel } from '@/features/baselines/detail/side-panels'
import { CommentThread } from '@/features/comments/comment-thread'
import { GroundJudgmentsPanel } from '@/features/compliance/ground-judgments-panel'
import { serverApi } from '@/shared/lib/api/server'
import { withClientNames } from '@/shared/clients/server-names'
import { routes } from '@/shared/lib/routes'
import { LinksPanel } from '@/shared/review/links-panel'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
import { ReviewPanel } from '@/shared/review/review-panel'
import { HERO } from '@/shared/ui/hero-images'

export default async function BaselinePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api, options] = await Promise.all([
    params,
    searchParams,
    getTranslations('baselines'),
    serverApi(),
    principleOptions(),
  ])
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/baselines/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!detail) notFound()
  const pick = requestedVersionNo(query['v'], detail.versions)
  const version =
    pick && pick !== detail.current.versionNo
      ? (
          await api.GET('/api/v1/baselines/{code}/versions/{versionNo}', {
            params: { path: { code, versionNo: pick } },
          })
        ).data
      : detail.current
  if (!version) notFound()
  const divisionNames = await withClientNames(
    api,
    Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name])),
    [version.scope],
  )
  const isCurrent = version.versionNo === detail.current.versionNo
  const ownItems = version.items.filter((item) => item.origin !== 'inherited')
  const copyScopes = options.writable.get(version.area)
  const canCopy =
    detail.lifecycle === 'active' && detail.versions.some((v) => v.status === 'approved') && copyScopes

  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.baselineDetail}
        compact
        wrapTitle
        title={version.name}
        action={
          <BaselineHeroActions
            code={code}
            version={version}
            versionCount={detail.versions.length}
            isCurrent={isCurrent}
            divisionNames={divisionNames}
            extra={
              canCopy ? (
                <CopyAsDraftButton
                  area="baselines"
                  code={code}
                  writable={copyScopes}
                  divisions={options.divisions}
                  className={heroButtonClass}
                />
              ) : null
            }
          />
        }
      />
      <div className="grid gap-8 px-4 pt-3 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
        <article className="flex min-w-0 flex-col gap-8">
          <BaselineDetailHeader
            code={code}
            detail={detail}
            version={version}
            scopeLabel={scopeLabelOf(version.scope, divisionNames, t('editor.scope.common'))}
            ownItemCount={ownItems.length}
          />
          <SourceNotice code={code} />
          {version.needsReview ? (
            <NeedsReviewPanel
              code={code}
              versionNo={version.versionNo}
              causes={version.needsReviewCauses}
              canClear={version.permissions.clearNeedsReview}
            />
          ) : null}
          <OverviewSection overview={version.overview} />
          <ItemsSection items={version.items} />
          <LineageSection version={version} />
          <CommentThread
            code={code}
            versionNo={version.versionNo}
            canWrite={version.permissions.comment}
            anchors={ownItems.map((item) => ({
              value: `item:${item.no}`,
              label: `#${item.no} ${item.technology.name}`,
            }))}
          />
        </article>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:pb-2">
          <ReviewPanel area="baselines" version={version} divisionNames={divisionNames} />
          <GroundJudgmentsPanel
            code={code}
            items={ownItems.map((item) => ({ no: item.no, label: item.technology.name }))}
          />
          <VersionHistoryPanel
            namespace="baselines.detail"
            versions={detail.versions}
            currentNo={version.versionNo}
            hrefOf={(n) => routes.baselines.detail(code, n)}
            compareHref={routes.baselines.compare(code)}
          />
          <BaselineLinksPanel referencedBy={detail.referencedBy} />
          <BaselineMetadataPanel detail={detail} version={version} isCurrent={isCurrent} />
          <LinksPanel code={code} />
        </aside>
      </div>
    </main>
  )
}
