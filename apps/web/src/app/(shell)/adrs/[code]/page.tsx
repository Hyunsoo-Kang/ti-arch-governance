import { notFound } from 'next/navigation'
import { CopyAsDraftButton, SourceNotice } from '@/shared/review/copy-as-draft'
import { adrOptions } from '../adr-options'
import { heroButtonClass } from '@/shared/ui/button'
import { getTranslations } from 'next-intl/server'
import { AdminHeading } from '../../admin/admin-heading'
import { ContextSection, ExceptionSection } from '@/features/adrs/detail/body-sections'
import { Consequences } from '@/features/adrs/detail/consequences'
import { DecisionLead } from '@/features/adrs/detail/decision-lead'
import { AdrDetailHeader } from '@/features/adrs/detail/detail-header'
import { GroundChips } from '@/features/adrs/detail/ground-chips'
import { AdrHeroActions } from '@/features/adrs/detail/hero-actions'
import { OptionsMatrix } from '@/features/adrs/detail/options-matrix'
import { VersionHistoryPanel } from '@/shared/review/record-panels'
import { AdrMetadataPanel, AdrRelationsPanel } from '@/features/adrs/detail/side-panels'
import { SupersedeChain } from '@/features/adrs/detail/supersede-chain'
import { requestedVersionNo } from '@/shared/review/record-view'
import { scopeLabelOf } from '@/shared/lib/divisions'
import { predecessorsOf, supersededByOf } from '@/features/adrs/detail/view-model'
import { ProvenanceNote } from '@/features/advisor/provenance-note'
import { CommentThread } from '@/features/comments/comment-thread'
import { serverApi } from '@/shared/lib/api/server'
import { withClientNames } from '@/shared/clients/server-names'
import { routes } from '@/shared/lib/routes'
import { LinksPanel } from '@/shared/review/links-panel'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
import { ReviewPanel } from '@/shared/review/review-panel'
import { HERO } from '@/shared/ui/hero-images'

export default async function AdrPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api, options] = await Promise.all([
    params,
    searchParams,
    getTranslations('adrs'),
    serverApi(),
    adrOptions(),
  ])
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/adrs/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!detail) notFound()
  const pick = requestedVersionNo(query['v'], detail.versions)
  const version =
    pick && pick !== detail.current.versionNo
      ? (
          await api.GET('/api/v1/adrs/{code}/versions/{versionNo}', {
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
  const supersededBy = supersededByOf(version, detail)
  const copyScopes = options.writable.get(version.area) ?? options.proposer ?? undefined
  const canCopy =
    detail.lifecycle === 'active' && detail.versions.some((v) => v.status === 'approved') && copyScopes

  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.adrDetail}
        compact
        wrapTitle
        title={version.title}
        action={
          <AdrHeroActions
            code={code}
            version={version}
            versionCount={detail.versions.length}
            isCurrent={isCurrent}
            divisionNames={divisionNames}
            extra={
              canCopy ? (
                <CopyAsDraftButton
                  area="adrs"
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
          <AdrDetailHeader
            code={code}
            detail={detail}
            version={version}
            scopeLabel={scopeLabelOf(version.scope, divisionNames, t('list.common'))}
            supersededBy={supersededBy}
            isCurrent={isCurrent}
          />
          <SourceNotice code={code} />
          <DecisionLead version={version} />
          {version.needsReview ? (
            <NeedsReviewPanel
              area="adrs"
              code={code}
              versionNo={version.versionNo}
              causes={version.needsReviewCauses}
              canClear={version.permissions.clearNeedsReview}
            />
          ) : null}
          {version.exception ? <ExceptionSection exception={version.exception} /> : null}
          <ContextSection context={version.context} />
          <OptionsMatrix version={version} />
          <Consequences version={version} />
          <GroundChips grounds={version.grounds} />
          <SupersedeChain
            code={version.citation}
            title={version.title}
            before={predecessorsOf(version, detail)}
            after={supersededBy}
          />
          <CommentThread
            code={code}
            versionNo={version.versionNo}
            canWrite={version.permissions.comment}
            anchorAllLabel={t('detail.wholeAdr')}
            anchors={version.options.map((o) => ({
              value: `option:${o.no}`,
              label: `${t('detail.options')} ${o.no} · ${o.name}`,
            }))}
          />
        </article>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:pb-2">
          <ReviewPanel area="adrs" version={version} divisionNames={divisionNames} />
          <ProvenanceNote code={code} versionNo={version.versionNo} />
          <VersionHistoryPanel
            namespace="adrs.detail"
            versions={detail.versions}
            currentNo={version.versionNo}
            hrefOf={(n) => routes.adrs.detail(code, n)}
            compareHref={routes.adrs.compare(code)}
          />
          <AdrRelationsPanel code={code} version={version} referencedBy={detail.referencedBy} />
          <AdrMetadataPanel detail={detail} version={version} isCurrent={isCurrent} />
          <LinksPanel code={code} />
        </aside>
      </div>
    </main>
  )
}
