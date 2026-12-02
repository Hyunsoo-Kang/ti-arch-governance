import {
  Archive,
  ArrowRight,
  CircleDot,
  FileText,
  GitCompare,
  History,
  Landmark,
  Link2,
  ListChecks,
  Pencil,
  Printer,
  Undo2,
} from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { AdminHeading } from '../../admin/admin-heading'
import { EffectiveItemsTable } from '@/features/baselines/effective-items-table'
import { CommentThread } from '@/features/comments/comment-thread'
import { GroundJudgmentsPanel } from '@/features/compliance/ground-judgments-panel'
import { DeprecateDialog, ReviseButton } from '@/shared/review/lifecycle-actions'
import { LinksPanel } from '@/shared/review/links-panel'
import { MetadataEditor } from '@/shared/review/metadata-editor'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
import { RequestReviewButton } from '@/shared/review/request-review-button'
import { ReviewPanel } from '@/shared/review/review-panel'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Citation } from '@/shared/ui/citation'
import { HERO } from '@/shared/ui/hero-images'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { AreaTag, FactStrip, SectionHead, stagger, VERSION_DOT } from '@/shared/ui/record'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'

const notice = 'flex items-start gap-2 rounded-xl px-4 py-2.5 text-sm'
const linkCls = 'font-bold text-link underline-offset-4 hover:underline'
const panel = 'flex flex-col gap-3 rounded-2xl bg-surface p-5'
const refChip =
  'group inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl bg-background px-3 py-1.5 text-sm transition-colors hover:bg-surface-2'

/**
 * 기준선 상세(003 FR-019): 머리(상태·요약 줄) → 개요 → 기준 항목 매트릭스(수준 범례·거르개) →
 * 근거·계보 → 댓글. 옆 칸(고정): 검토·컴플라이언스 역조회·버전 이력·연결·분류
 */
export default async function BaselinePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, tm, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('baselines'),
    getTranslations('principles.metadata'),
    serverApi(),
  ])
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/baselines/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!detail) notFound()
  const requested = Number(query['v'])
  const pick =
    Number.isInteger(requested) && detail.versions.some((v) => v.versionNo === requested) ? requested : null
  const version =
    pick && pick !== detail.current.versionNo
      ? (
          await api.GET('/api/v1/baselines/{code}/versions/{versionNo}', {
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
  const isCurrent = version.versionNo === detail.current.versionNo
  const latestApproved = version.latestApprovedVersionNo
  const stale =
    latestApproved !== null && version.versionNo !== latestApproved && version.status === 'superseded'
  const ownItems = version.items.filter((item) => item.origin !== 'inherited')
  const history = [...detail.versions].reverse()

  const heroButton = 'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'
  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.baselineDetail}
        compact
        wrapTitle
        title={version.name}
        action={
          <div className="flex flex-wrap gap-2">
            {detail.versions.length > 1 ? (
              <Button asChild variant="outline" className={heroButton}>
                <Link href={`/baselines/${code}/compare`}>
                  <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.compare')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.export && isCurrent ? (
              <Button asChild variant="outline" className={heroButton}>
                <Link href={`/baselines/${code}/print`}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.print')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.revise ? (
              <ReviseButton area="baselines" code={code} className={`h-10 ${heroButton}`} />
            ) : null}
            {version.permissions.edit ? (
              <Button asChild className="rounded-full">
                <Link href={`/baselines/${code}/edit?v=${version.versionNo}`}>
                  <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.edit')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.requestReview ? (
              <RequestReviewButton
                area="baselines"
                version={version}
                divisionNames={divisionNames}
                className="h-10 rounded-full"
              />
            ) : null}
          </div>
        }
      />
      <div className="grid gap-8 px-4 pt-3 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
        <article className="flex min-w-0 flex-col gap-8">
          <header className="m-fade-up flex flex-col gap-3" style={stagger(0)}>
            <div className="flex flex-wrap items-center gap-2">
              <Citation citation={version.citation} copyText={`${version.citation} ${version.name}`} />
              <StatusBadge status={version.status} className="px-2.5 py-1 text-sm font-bold" />
              {version.needsReview ? <NeedsReviewBadge /> : null}
            </div>
            <FactStrip
              rows={[
                { key: 'area', label: t('detail.area'), value: <AreaTag area={version.area} /> },
                { key: 'scope', label: t('detail.scope'), value: scopeLabel },
                {
                  key: 'approvedAt',
                  label: t('detail.approvedAt'),
                  value: version.approvedAt ? (
                    <span className="tabular-nums">{formatKstDate(version.approvedAt)}</span>
                  ) : (
                    <span className="text-muted">{t('detail.unapproved')}</span>
                  ),
                },
                { key: 'owner', label: t('detail.owner'), value: <UserRef user={detail.owner} /> },
                {
                  key: 'items',
                  label: t('detail.itemsFact'),
                  value: (
                    <span className="tabular-nums">
                      {t('detail.itemsFactValue', { count: version.items.length })}
                      {ownItems.length < version.items.length ? (
                        <span className="text-xs text-muted">
                          {' · '}
                          {t('detail.itemsOwnValue', { count: ownItems.length })}
                        </span>
                      ) : null}
                    </span>
                  ),
                },
                {
                  key: 'version',
                  label: t('detail.version'),
                  value: (
                    <span className="flex flex-wrap items-center gap-1">
                      {detail.versions.map((v) => {
                        const on = v.versionNo === version.versionNo
                        return (
                          <Link
                            key={v.versionNo}
                            href={`/baselines/${code}?v=${v.versionNo}`}
                            aria-current={on ? 'page' : undefined}
                            className={cn(
                              'rounded-md px-1.5 py-0.5 font-mono text-xs font-bold transition-colors',
                              on
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-surface-2 text-muted hover:text-primary',
                            )}
                          >
                            {t('detail.versionLabel', { versionNo: v.versionNo })}
                          </Link>
                        )
                      })}
                    </span>
                  ),
                },
              ]}
            />
            {stale ? (
              <p role="status" className={cn(notice, 'bg-st-needs/10')}>
                <History aria-hidden className="mt-0.5 size-4 shrink-0 text-st-needs" />
                <span>
                  {t('detail.superseded')}{' '}
                  <Link href={`/baselines/${code}`} className={linkCls}>
                    {t('detail.latest', { versionNo: latestApproved })}
                  </Link>
                </span>
              </p>
            ) : null}
            {detail.lifecycle === 'deprecated' ? (
              <p role="status" className={cn(notice, 'bg-surface text-muted')}>
                <Archive aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  {t('detail.deprecated')}
                  {detail.replacedBy ? (
                    <>
                      {' '}
                      <Link href={`/baselines/${detail.replacedBy}`} className={linkCls}>
                        {t('detail.replacedBy', { code: detail.replacedBy })}
                      </Link>
                    </>
                  ) : null}
                </span>
              </p>
            ) : null}
            {detail.openDraftVersionNo && version.versionNo !== detail.openDraftVersionNo ? (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Pencil aria-hidden className="size-3.5" />
                <Link href={`/baselines/${code}?v=${detail.openDraftVersionNo}`} className={linkCls}>
                  {t('detail.openDraft', { versionNo: detail.openDraftVersionNo })}
                </Link>
              </p>
            ) : null}
            {version.overview.trim() ? null : (
              <p className="flex items-center gap-2 text-sm text-muted">
                <FileText aria-hidden className="size-3.5 shrink-0" />
                <span>
                  <span className="font-bold">{t('detail.overview')}</span> · {t('detail.emptyField')}
                </span>
              </p>
            )}
          </header>

          {version.needsReview ? (
            <NeedsReviewPanel
              code={code}
              versionNo={version.versionNo}
              causes={version.needsReviewCauses}
              canClear={version.permissions.clearNeedsReview}
            />
          ) : null}

          {version.overview.trim() ? (
            <section
              aria-labelledby="overview-title"
              className="m-fade-up flex flex-col gap-2"
              style={stagger(1)}
            >
              <SectionHead id="overview-title" icon={FileText} title={t('detail.overview')} />
              <Markdown source={version.overview} className="max-w-[72ch]" />
            </section>
          ) : null}

          <section aria-labelledby="items-title" className="m-fade-up flex flex-col gap-3" style={stagger(2)}>
            <SectionHead
              id="items-title"
              icon={ListChecks}
              title={t('detail.items')}
              meta={t('detail.itemCount', { count: version.items.length })}
            />
            <EffectiveItemsTable items={version.items} />
          </section>

          <section
            aria-labelledby="grounds-title"
            className="m-fade-up flex flex-col gap-3"
            style={stagger(5)}
          >
            <SectionHead
              id="grounds-title"
              icon={Landmark}
              title={t('detail.lineage')}
              meta={version.grounds.length + (version.base ? 1 : 0) || null}
            />
            <dl className="flex flex-col divide-y divide-border/70 rounded-2xl bg-surface">
              <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
                <dt className="shrink-0 pt-1.5 text-[11px] font-bold tracking-wide text-muted sm:w-24">
                  {t('detail.grounds')}
                </dt>
                <dd className="min-w-0 flex-1">
                  {version.grounds.length === 0 ? (
                    <p className="pt-1 text-sm text-muted">{t('detail.noGrounds')}</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {version.grounds.map((ref) => (
                        <li key={ref.citation} className="min-w-0">
                          <Link href={`/principles/${ref.code}?v=${ref.versionNo}`} className={refChip}>
                            <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-[10px] font-black text-primary">
                              {t('detail.groundKind')}
                            </span>
                            <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                              {ref.citation}
                            </span>
                            <span className="min-w-0 truncate font-medium">{ref.name}</span>
                            {ref.state !== 'current' ? (
                              <span className="text-xs font-bold text-st-needs">
                                {t(`detail.refState.${ref.state}`)}
                              </span>
                            ) : null}
                            {ref.latestVersionNo && ref.latestVersionNo > ref.versionNo ? (
                              <span className="text-xs text-muted">
                                {t('detail.latestRef', { version: ref.latestVersionNo })}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </dd>
              </div>
              <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
                <dt className="shrink-0 pt-1.5 text-[11px] font-bold tracking-wide text-muted sm:w-24">
                  {t('detail.base')}
                </dt>
                <dd className="min-w-0 flex-1">
                  {version.base ? (
                    <ol className="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
                      <li className="min-w-0">
                        <Link
                          href={`/baselines/${version.base.code}?v=${version.base.versionNo}`}
                          className={refChip}
                        >
                          <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                            {version.base.citation}
                          </span>
                          <span className="min-w-0 truncate font-medium">{version.base.name}</span>
                          {version.base.state !== 'current' ? (
                            <span className="text-xs font-bold text-st-needs">
                              {t(`detail.refState.${version.base.state}`)}
                            </span>
                          ) : null}
                          {version.base.latestVersionNo &&
                          version.base.latestVersionNo > version.base.versionNo ? (
                            <span className="text-xs text-muted">
                              {t('detail.latestRef', { version: version.base.latestVersionNo })}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                      <li aria-hidden className="grid place-items-center px-1 text-muted">
                        <ArrowRight className="size-4 rotate-90 sm:rotate-0" />
                      </li>
                      <li className="inline-flex min-w-0 items-center gap-2 rounded-xl bg-primary/10 px-3 py-1.5 text-sm">
                        <span className="text-[11px] font-black text-primary">
                          {t('detail.thisBaseline')}
                        </span>
                        <span className="font-mono text-xs font-bold">{version.citation}</span>
                      </li>
                    </ol>
                  ) : (
                    <p className="pt-1 text-sm text-muted">{t('detail.noBaseShort')}</p>
                  )}
                </dd>
              </div>
            </dl>
          </section>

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

          <section aria-labelledby="history-title" className={panel}>
            <h2 id="history-title" className="flex items-center gap-2 text-base font-black text-brand">
              <History aria-hidden className="size-4" />
              {t('detail.history')}
              <span className="font-mono text-xs font-bold text-muted">{detail.versions.length}</span>
            </h2>
            <ol className="relative flex flex-col">
              {history.map((v, i) => {
                const on = v.versionNo === version.versionNo
                return (
                  <li key={v.versionNo} className="relative flex gap-3 pb-3 last:pb-0">
                    {i < history.length - 1 ? (
                      <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-px bg-border" />
                    ) : null}
                    <span
                      aria-hidden
                      className={cn(
                        'relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-surface',
                        VERSION_DOT[v.status] ?? 'bg-muted',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/baselines/${code}?v=${v.versionNo}`}
                        aria-current={on ? 'page' : undefined}
                        className={cn(
                          '-mx-1.5 flex flex-wrap items-center gap-2 rounded-lg px-1.5 py-0.5 text-sm hover:text-primary',
                          on && 'bg-background font-bold',
                        )}
                      >
                        <span className="font-mono text-xs">
                          {t('detail.versionLabel', { versionNo: v.versionNo })}
                        </span>
                        <StatusBadge status={v.status} />
                        <span className="text-xs text-muted">
                          {formatKstDate(v.approvedAt ?? v.createdAt)}
                        </span>
                      </Link>
                      {v.approvedBy.length > 0 ? (
                        <p className="mt-0.5 text-xs text-muted">
                          {t('detail.approvedBy', { names: v.approvedBy.map((u) => u.name).join(', ') })}
                        </p>
                      ) : null}
                      {v.rejectionReasons.map((reason, ri) => (
                        <p key={ri} className="mt-0.5 flex gap-1 text-xs text-st-rejected">
                          <Undo2 aria-hidden className="mt-0.5 size-3 shrink-0" />
                          {reason}
                        </p>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ol>
            {detail.versions.length > 1 ? (
              <Link
                href={`/baselines/${code}/compare`}
                className="inline-flex items-center gap-1.5 self-start text-xs font-bold text-link hover:underline"
              >
                <GitCompare aria-hidden className="size-3.5" />
                {t('detail.compare')}
              </Link>
            ) : null}
          </section>

          <section aria-labelledby="links-title" className={panel}>
            <h2 id="links-title" className="flex items-center gap-2 text-base font-black text-brand">
              <Link2 aria-hidden className="size-4" />
              {t('detail.links')}
            </h2>
            <div className="flex flex-col gap-1.5">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-muted">
                <CircleDot aria-hidden className="size-3.5" />
                {t('detail.referencedBy')}
                <span className="font-mono">{detail.referencedBy.length}</span>
              </h3>
              {detail.referencedBy.length === 0 ? (
                <p className="text-xs text-muted">{t('detail.none')}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {detail.referencedBy.map((link) => (
                    <li key={link.citation} className="flex min-w-0 items-center gap-2 text-sm">
                      <span className="font-mono text-xs font-bold">{link.citation}</span>
                      <span className={cn('min-w-0 truncate', !link.accessible && 'text-muted italic')}>
                        {link.accessible ? link.title : t('detail.hidden')}
                      </span>
                      {link.needsReview ? <NeedsReviewBadge /> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section aria-labelledby="meta-title" className={panel}>
            <h2 id="meta-title" className="text-base font-black text-brand">
              {tm('title')}
            </h2>
            <MetadataEditor detail={detail} editable={version.permissions.metadata} />
            {version.permissions.deprecate && isCurrent ? (
              <div className="border-t pt-3">
                <DeprecateDialog
                  area="baselines"
                  version={version}
                  approved={version.status === 'approved'}
                />
              </div>
            ) : null}
            {version.author.id !== detail.owner.id ? (
              <p className="text-xs text-muted">
                {t('detail.author')} <UserRef user={version.author} />
              </p>
            ) : null}
          </section>
          <LinksPanel code={code} />
        </aside>
      </div>
    </main>
  )
}
