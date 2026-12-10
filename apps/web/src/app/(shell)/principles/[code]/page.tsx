import { GitCompare, History, Pencil, Printer } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isRequirementPrinciple } from '@tig/rules'
import { getTranslations } from 'next-intl/server'
import { AdminHeading } from '../../admin/admin-heading'
import { CommentThread } from '@/features/comments/comment-thread'
import { GroundJudgmentsPanel } from '@/features/compliance/ground-judgments-panel'
import { ActionableBody } from '@/features/principles/body/actionable-body'
import { LegacyBody } from '@/features/principles/body/legacy-body'
import { scopeClientIds, scopeLabelOf } from '@/shared/lib/divisions'
import { isActionable } from '@/features/principles/principle-sections'
import { DeprecateDialog, ReviseButton } from '@/shared/review/lifecycle-actions'
import { CopyAsDraftButton, SourceNotice } from '@/shared/review/copy-as-draft'
import { principleOptions } from '../principle-options'
import { MetadataEditor } from '@/shared/review/metadata-editor'
import { SupersededVersionNotice } from '@/shared/review/record-panels'
import { newerApprovedVersionNo } from '@/shared/review/record-view'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { ReviewPanel } from '@/shared/review/review-panel'
import { serverApi } from '@/shared/lib/api/server'
import { withClientNames } from '@/shared/clients/server-names'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { Citation } from '@/shared/ui/citation'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { HERO } from '@/shared/ui/hero-images'
import { routes } from '@/shared/lib/routes'

export default async function PrinciplePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api, options] = await Promise.all([
    params,
    searchParams,
    getTranslations('principles'),
    serverApi(),
    principleOptions(),
  ])
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/principles/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!detail) notFound()
  const requested = Number(query['v'])
  const pick =
    Number.isInteger(requested) && detail.versions.some((v) => v.versionNo === requested) ? requested : null
  const version =
    pick && pick !== detail.current.versionNo
      ? (
          await api.GET('/api/v1/principles/{code}/versions/{versionNo}', {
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
  const scopeLabel = scopeLabelOf(version.scope, divisionNames, t('editor.scope.common'))
  // 067 고객사 범위 원칙만 프로젝트를 고른다(응답 타입에 ids가 없어 런타임 모양을 읽는다)
  const clientIds = scopeClientIds(version.scope)
  const latestApproved = newerApprovedVersionNo(version)
  const copyScopes = options.writable.get(version.area)
  const canCopy =
    detail.lifecycle === 'active' && detail.versions.some((v) => v.status === 'approved') && copyScopes

  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.principleDetail}
        title={version.name}
        lead={`${version.area} · ${scopeLabel}`}
        action={
          <div className="flex flex-wrap gap-2">
            {canCopy ? (
              <CopyAsDraftButton
                area="principles"
                code={code}
                writable={copyScopes}
                divisions={options.divisions}
                className={heroButtonClass}
              />
            ) : null}
            {detail.versions.length > 1 ? (
              <Button asChild variant="outline" className={heroButtonClass}>
                <Link href={routes.principles.compare(code)}>
                  <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.compare')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.export && version.versionNo === detail.current.versionNo ? (
              <Button asChild variant="outline" className={heroButtonClass}>
                <Link href={routes.principles.print(code)}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.print')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.revise ? (
              <ReviseButton area="principles" code={code} className={`h-10 ${heroButtonClass}`} />
            ) : null}
            {version.permissions.edit ? (
              <Button asChild className="rounded-full">
                <Link href={routes.principles.edit(code, version.versionNo)}>
                  <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.edit')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.requestReview ? (
              <RequestReviewButton
                area="principles"
                version={version}
                divisionNames={divisionNames}
                className="h-10 rounded-full"
              />
            ) : null}
          </div>
        }
      />
      <div className="grid gap-8 px-4 pt-2 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
        <article className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Citation citation={version.citation} copyText={`${version.citation} ${version.name}`} />
              <StatusBadge status={version.status} />
              {version.needsReview ? <NeedsReviewBadge /> : null}
            </div>
            <SourceNotice code={code} />
            {latestApproved !== null ? (
              <SupersededVersionNotice
                message={t('detail.superseded')}
                latestLabel={t('detail.latest', { versionNo: latestApproved })}
                latestHref={routes.principles.detail(code)}
              />
            ) : null}
            {detail.lifecycle === 'deprecated' ? (
              <p role="status" className="rounded-xl border bg-surface px-4 py-2.5 text-sm text-muted">
                {t('detail.deprecated')}
                {detail.replacedBy ? (
                  <>
                    {' '}
                    <Link
                      href={routes.principles.detail(detail.replacedBy)}
                      className="font-bold text-link underline-offset-4 hover:underline"
                    >
                      {t('detail.replacedBy', { code: detail.replacedBy })}
                    </Link>
                  </>
                ) : null}
              </p>
            ) : null}
            {detail.openDraftVersionNo && version.versionNo !== detail.openDraftVersionNo ? (
              <p className="text-sm text-muted">
                <Link
                  href={routes.principles.detail(code, detail.openDraftVersionNo)}
                  className="font-bold text-link underline-offset-4 hover:underline"
                >
                  {t('detail.openDraft', { versionNo: detail.openDraftVersionNo })}
                </Link>
              </p>
            ) : null}
          </div>

          {isActionable(version) ? (
            <ActionableBody
              body={version.actionable}
              referencedBy={detail.referencedBy}
              scope={scopeLabel}
              requirement={isRequirementPrinciple(version.name, version.scope.kind)}
            />
          ) : (
            <LegacyBody version={version} />
          )}

          <section aria-labelledby="links-title" className="grid gap-6 border-t pt-6 md:grid-cols-2">
            <h2 id="links-title" className="sr-only">
              {t('detail.links')}
            </h2>
            {[
              { title: t('detail.related'), links: version.related },
              { title: t('detail.referencedBy'), links: detail.referencedBy },
            ].map(({ title, links }) => (
              <div key={title}>
                <h3 className="text-sm font-black text-brand">{title}</h3>
                {links.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">{t('detail.noLinks')}</p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {links.map((link) => (
                      <li key={link.citation} className="flex items-center gap-2 text-sm">
                        <span className="font-mono text-xs font-bold">{link.citation}</span>
                        <span className={cn('truncate', !link.accessible && 'text-muted italic')}>
                          {link.accessible ? link.title : t('detail.hidden')}
                        </span>
                        {link.needsReview ? <NeedsReviewBadge /> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>

          <CommentThread code={code} versionNo={version.versionNo} canWrite={version.permissions.comment} />
        </article>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <ReviewPanel area="principles" version={version} divisionNames={divisionNames} />
          <GroundJudgmentsPanel code={code} />
          <section
            aria-labelledby="meta-title"
            className="flex flex-col gap-3 rounded-2xl border bg-surface p-5"
          >
            <h2 id="meta-title" className="text-base font-black text-brand">
              {t('metadata.title')}
            </h2>
            <MetadataEditor
              detail={detail}
              editable={version.permissions.metadata}
              {...(clientIds.length > 0 || detail.project
                ? { project: { current: detail.project, divisions: version.scope.codes ?? [], clientIds } }
                : {})}
            />
            {version.permissions.deprecate && version.versionNo === detail.current.versionNo ? (
              <div className="border-t pt-3">
                <DeprecateDialog area="principles" version={version} />
              </div>
            ) : null}
            <p className="text-xs text-muted">
              {t('detail.owner')} <UserRef user={detail.owner} />
            </p>
          </section>
          <section
            aria-labelledby="history-title"
            className="flex flex-col gap-2 rounded-2xl border bg-surface p-5"
          >
            <h2 id="history-title" className="flex items-center gap-2 text-base font-black text-brand">
              <History aria-hidden className="size-4" />
              {t('detail.history')}
            </h2>
            <ol className="flex flex-col divide-y">
              {[...detail.versions].reverse().map((v) => (
                <li key={v.versionNo} className="py-2.5">
                  <Link
                    href={routes.principles.detail(code, v.versionNo)}
                    aria-current={v.versionNo === version.versionNo ? 'page' : undefined}
                    className={cn(
                      'flex flex-wrap items-center gap-2 rounded-lg text-sm hover:text-primary',
                      v.versionNo === version.versionNo && 'font-bold',
                    )}
                  >
                    <span className="font-mono text-xs">
                      {t('detail.versionLabel', { versionNo: v.versionNo })}
                    </span>
                    <StatusBadge status={v.status} />
                    <span className="text-xs text-muted">{formatKstDate(v.approvedAt ?? v.createdAt)}</span>
                  </Link>
                  {v.approvedBy.length > 0 ? (
                    <p className="mt-1 text-xs text-muted">
                      {t('detail.approvedBy', { names: v.approvedBy.map((u) => u.name).join(', ') })}
                    </p>
                  ) : null}
                  {v.rejectionReasons.map((reason, i) => (
                    <p key={i} className="mt-1 text-xs text-st-rejected">
                      {reason}
                    </p>
                  ))}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </main>
  )
}
