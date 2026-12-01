import { GitCompare, History, Pencil, Printer } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { AdminHeading } from '../../admin/admin-heading'
import { CommentThread } from '@/features/comments/comment-thread'
import { GroundJudgmentsPanel } from '@/features/compliance/ground-judgments-panel'
import { DeprecateDialog, ReviseButton } from '@/shared/review/lifecycle-actions'
import { MetadataEditor } from '@/shared/review/metadata-editor'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { ReviewPanel } from '@/shared/review/review-panel'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Citation } from '@/shared/ui/citation'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { HERO } from '@/shared/ui/hero-images'

const FIELDS = ['statement', 'rationale', 'implications'] as const

export default async function PrinciplePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('principles'),
    serverApi(),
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
  const divisionNames = Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))
  const scopeLabel =
    version.scope.kind === 'common'
      ? t('editor.scope.common')
      : (version.scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(' · ')
  const latestApproved = version.latestApprovedVersionNo
  const stale =
    latestApproved !== null && version.versionNo !== latestApproved && version.status === 'superseded'

  const heroButton = 'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'
  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.principleDetail}
        title={version.name}
        lead={`${version.area} · ${scopeLabel}`}
        action={
          <div className="flex flex-wrap gap-2">
            {detail.versions.length > 1 ? (
              <Button asChild variant="outline" className={heroButton}>
                <Link href={`/principles/${code}/compare`}>
                  <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.compare')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.export && version.versionNo === detail.current.versionNo ? (
              <Button asChild variant="outline" className={heroButton}>
                <Link href={`/principles/${code}/print`}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.print')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.revise ? (
              <ReviseButton code={code} className={`h-10 ${heroButton}`} />
            ) : null}
            {version.permissions.edit ? (
              <Button asChild className="rounded-full">
                <Link href={`/principles/${code}/edit?v=${version.versionNo}`}>
                  <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.edit')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.requestReview ? (
              <RequestReviewButton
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
            {stale ? (
              <p
                role="status"
                className="rounded-xl border border-st-needs/40 bg-st-needs/8 px-4 py-2.5 text-sm"
              >
                {t('detail.superseded')}{' '}
                <Link
                  href={`/principles/${code}`}
                  className="font-bold text-link underline-offset-4 hover:underline"
                >
                  {t('detail.latest', { versionNo: latestApproved })}
                </Link>
              </p>
            ) : null}
            {detail.lifecycle === 'deprecated' ? (
              <p role="status" className="rounded-xl border bg-surface px-4 py-2.5 text-sm text-muted">
                {t('detail.deprecated')}
                {detail.replacedBy ? (
                  <>
                    {' '}
                    <Link
                      href={`/principles/${detail.replacedBy}`}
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
                  href={`/principles/${code}?v=${detail.openDraftVersionNo}`}
                  className="font-bold text-link underline-offset-4 hover:underline"
                >
                  {t('detail.openDraft', { versionNo: detail.openDraftVersionNo })}
                </Link>
              </p>
            ) : null}
          </div>

          {FIELDS.map((field) => (
            <section key={field} aria-labelledby={`${field}-title`}>
              <h2 id={`${field}-title`} className="text-sm font-black tracking-wide text-muted">
                {t(`editor.field.${field}.label`)}
              </h2>
              {version[field].trim() ? (
                <Markdown source={version[field]} className="mt-2" />
              ) : (
                <p className="mt-2 text-sm text-muted">{t('detail.emptyField')}</p>
              )}
            </section>
          ))}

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
          <ReviewPanel version={version} divisionNames={divisionNames} />
          <GroundJudgmentsPanel code={code} />
          <section
            aria-labelledby="meta-title"
            className="flex flex-col gap-3 rounded-2xl border bg-surface p-5"
          >
            <h2 id="meta-title" className="text-base font-black text-brand">
              {t('metadata.title')}
            </h2>
            <MetadataEditor detail={detail} editable={version.permissions.metadata} />
            {version.permissions.deprecate && version.versionNo === detail.current.versionNo ? (
              <div className="border-t pt-3">
                <DeprecateDialog version={version} approved={version.status === 'approved'} />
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
                    href={`/principles/${code}?v=${v.versionNo}`}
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
