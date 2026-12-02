import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  GitCompare,
  History,
  Landmark,
  Network,
  Layers,
  Pencil,
  Printer,
  ShieldAlert,
} from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { AdminHeading } from '../../admin/admin-heading'
import { ReturnProposalDialog, SupersedeButton, TakeoverButton } from '@/features/adrs/adr-actions'
import { AdrStatusBadge } from '@/features/adrs/adr-status-badge'
import { CommentThread } from '@/features/comments/comment-thread'
import { DeprecateDialog, ReviseButton } from '@/shared/review/lifecycle-actions'
import { LinksPanel } from '@/shared/review/links-panel'
import { ProvenanceNote } from '@/features/advisor/provenance-note'
import { MetadataEditor } from '@/shared/review/metadata-editor'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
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

const LEVEL_TONE: Record<string, string> = {
  standard: 'text-st-accepted',
  allowed: 'text-link',
  sunset: 'text-st-needs',
  prohibited: 'text-st-rejected',
}

/** ADR 상세(004 FR-018): 결정·배경·대안·결과, 근거와 대체 관계 양방향, 검토·이력 */
export default async function AdrPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, tl, tm, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('adrs'),
    getTranslations('baselines.levels'),
    getTranslations('principles.metadata'),
    serverApi(),
  ])
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/adrs/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!detail) notFound()
  const requested = Number(query['v'])
  const pick =
    Number.isInteger(requested) && detail.versions.some((v) => v.versionNo === requested) ? requested : null
  const version =
    pick && pick !== detail.current.versionNo
      ? (
          await api.GET('/api/v1/adrs/{code}/versions/{versionNo}', {
            params: { path: { code, versionNo: pick } },
          })
        ).data
      : detail.current
  if (!version) notFound()
  const divisionNames = Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))
  const scopeLabel =
    version.scope.kind === 'common'
      ? t('list.common')
      : (version.scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(' · ')
  const isCurrent = version.versionNo === detail.current.versionNo
  const chosen = version.decision?.optionNo
  const supersededBy =
    version.supersededBy ?? (detail.supersededBy ? { code: detail.supersededBy, title: '' } : null)
  const heroButton = 'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'

  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.adrDetail}
        title={version.title}
        lead={`${version.area} · ${scopeLabel}${version.systems.length > 0 ? ` · ${version.systems.map((s) => s.name).join(', ')}` : ''}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className={heroButton}>
              <Link href={`/adrs/${code}/graph`}>
                <Network aria-hidden strokeWidth={1.75} className="size-4" />
                {t('detail.graph')}
              </Link>
            </Button>
            {detail.versions.length > 1 ? (
              <Button asChild variant="outline" className={heroButton}>
                <Link href={`/adrs/${code}/compare`}>
                  <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.compare')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.export && version.approvedAt ? (
              <Button asChild variant="outline" className={heroButton}>
                <Link href={`/adrs/${code}/print?v=${version.versionNo}`}>
                  <Printer aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.print')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.supersede && isCurrent ? (
              <SupersedeButton code={code} className={`h-10 ${heroButton}`} />
            ) : null}
            {version.permissions.revise ? (
              <ReviseButton area="adrs" code={code} className={`h-10 ${heroButton}`} />
            ) : null}
            {version.permissions.takeover ? (
              <TakeoverButton code={code} className="h-10 rounded-full" />
            ) : null}
            {version.permissions.edit ? (
              <Button asChild className="rounded-full">
                <Link href={`/adrs/${code}/edit?v=${version.versionNo}`}>
                  <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('detail.edit')}
                </Link>
              </Button>
            ) : null}
            {version.permissions.requestReview ? (
              <RequestReviewButton
                area="adrs"
                version={version}
                divisionNames={divisionNames}
                className="h-10 rounded-full"
                exception={version.conformance.map((c) => ({
                  citation: c.citation,
                  technology: c.technology.name,
                  requirement: c.requirement,
                }))}
              />
            ) : null}
          </div>
        }
      />
      <div className="grid gap-8 px-4 pt-2 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
        <article className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Citation citation={version.citation} copyText={`${version.citation} ${version.title}`} />
              <AdrStatusBadge status={version.displayStatus} supersededBy={supersededBy?.code ?? null} />
              {version.needsReview ? <NeedsReviewBadge /> : null}
            </div>
            {supersededBy ? (
              <p
                role="status"
                className="rounded-xl border border-st-superseded/40 bg-st-superseded/6 px-4 py-2.5 text-sm"
              >
                {t('detail.superseded', { code: supersededBy.code })}{' '}
                <Link
                  href={`/adrs/${supersededBy.code}`}
                  className="font-bold text-link underline-offset-4 hover:underline"
                >
                  {supersededBy.code}
                  {supersededBy.title ? ` ${supersededBy.title}` : ''}
                </Link>
              </p>
            ) : detail.lifecycle === 'deprecated' ? (
              <p role="status" className="rounded-xl border bg-surface px-4 py-2.5 text-sm text-muted">
                {t('detail.deprecated')}
              </p>
            ) : null}
            {!isCurrent && version.latestApprovedVersionNo && version.status === 'superseded' ? (
              <p
                role="status"
                className="rounded-xl border border-st-needs/40 bg-st-needs/8 px-4 py-2.5 text-sm"
              >
                {t('detail.supersededVersion')}{' '}
                <Link
                  href={`/adrs/${code}`}
                  className="font-bold text-link underline-offset-4 hover:underline"
                >
                  {t('detail.latest', { versionNo: version.latestApprovedVersionNo })}
                </Link>
              </p>
            ) : null}
            {detail.openDraftVersionNo && version.versionNo !== detail.openDraftVersionNo ? (
              <p className="text-sm text-muted">
                <Link
                  href={`/adrs/${code}?v=${detail.openDraftVersionNo}`}
                  className="font-bold text-link underline-offset-4 hover:underline"
                >
                  {t('detail.openDraft', { versionNo: detail.openDraftVersionNo })}
                </Link>
              </p>
            ) : null}
            {version.proposal ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-st-waiver/40 bg-st-waiver/6 px-4 py-2.5 text-sm text-st-waiver">
                <span className="min-w-0 flex-1">{t('editor.proposal.waiting')}</span>
                {version.permissions.returnProposal ? <ReturnProposalDialog code={code} /> : null}
              </div>
            ) : null}
          </div>

          {version.needsReview ? (
            <NeedsReviewPanel
              area="adrs"
              code={code}
              versionNo={version.versionNo}
              causes={version.needsReviewCauses}
              canClear={version.permissions.clearNeedsReview}
            />
          ) : null}

          <section
            aria-labelledby="decision-title"
            className={cn(
              'flex flex-col gap-2 rounded-2xl border p-5',
              version.decision ? 'border-st-accepted/40 bg-st-accepted/5' : 'bg-surface',
            )}
          >
            <h2 id="decision-title" className="flex items-center gap-2 text-sm font-black text-st-accepted">
              <CheckCircle2 aria-hidden className="size-4" />
              {t('detail.decision')}
            </h2>
            {version.decision ? (
              <>
                <p className="text-lg font-black text-foreground">{version.decision.optionName}</p>
                {version.decision.rationale.trim() ? <Markdown source={version.decision.rationale} /> : null}
              </>
            ) : (
              <p className="text-sm text-muted">{t('detail.noDecision')}</p>
            )}
          </section>

          {version.exception ? (
            <section
              aria-labelledby="exception-title"
              className="flex flex-col gap-2 rounded-2xl border border-st-needs/40 bg-st-needs/6 p-5"
            >
              <h2 id="exception-title" className="flex items-center gap-2 text-sm font-black text-st-needs">
                <ShieldAlert aria-hidden className="size-4" />
                {t('detail.exception')}
              </h2>
              <p className="text-xs text-muted">{t('detail.exceptionLead')}</p>
              <p className="text-sm whitespace-pre-wrap">{version.exception.reason}</p>
              <ul className="flex flex-col gap-1 text-xs">
                {version.exception.conflicts.map((c) => (
                  <li key={`${c.citation}-${c.technology}`} className="flex flex-wrap gap-x-2">
                    <span className="font-bold">{c.technology}</span>
                    <span className={cn('font-bold', LEVEL_TONE[c.level])}>
                      {c.level in LEVEL_TONE ? tl(c.level as 'standard') : c.level}
                    </span>
                    <Link
                      href={`/baselines/${c.citation.split('@')[0]}`}
                      className="font-mono text-muted hover:text-primary"
                    >
                      {c.citation}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="context-title">
            <h2 id="context-title" className="text-base font-black text-brand">
              {t('detail.context')}
            </h2>
            {version.context.trim() ? (
              <Markdown source={version.context} className="mt-2" />
            ) : (
              <p className="mt-2 text-sm text-muted">{t('detail.none')}</p>
            )}
          </section>

          {version.drivers.length > 0 ? (
            <section aria-labelledby="drivers-title">
              <h2 id="drivers-title" className="text-base font-black text-brand">
                {t('detail.drivers')}
              </h2>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm">
                {version.drivers.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="options-title" className="flex flex-col gap-3">
            <h2 id="options-title" className="text-base font-black text-brand">
              {t('detail.options')}
            </h2>
            {version.options.length === 0 ? (
              <p className="text-sm text-muted">{t('detail.none')}</p>
            ) : (
              <ol className="grid gap-3 md:grid-cols-2">
                {version.options.map((o) => {
                  const on = o.no === chosen
                  return (
                    <li
                      key={o.no}
                      id={`option-${o.no}`}
                      className={cn(
                        'flex flex-col gap-2 rounded-2xl border bg-background p-4',
                        on && 'border-st-accepted/60 ring-1 ring-st-accepted/30',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-black text-muted tabular-nums">
                          {o.no}
                        </span>
                        <p className="min-w-0 flex-1 truncate font-bold">{o.name}</p>
                        {on ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-st-accepted/40 bg-st-accepted/15 px-2 py-0.5 text-xs font-bold text-st-accepted">
                            <CheckCircle2 aria-hidden className="size-3.5" />
                            {t('detail.chosen')}
                          </span>
                        ) : null}
                      </div>
                      {o.description.trim() ? <Markdown source={o.description} className="text-sm" /> : null}
                      <div className="grid gap-3 text-[13px] sm:grid-cols-2">
                        <ProsCons title={t('detail.pros')} lines={o.pros} tone="bg-st-accepted" />
                        <ProsCons title={t('detail.cons')} lines={o.cons} tone="bg-st-rejected" />
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>

          {version.consequences.positive.length +
            version.consequences.negative.length +
            version.consequences.risks.length >
          0 ? (
            <section aria-labelledby="consequences-title" className="flex flex-col gap-3">
              <h2 id="consequences-title" className="text-base font-black text-brand">
                {t('detail.consequences')}
              </h2>
              <div className="grid gap-3 md:grid-cols-3">
                <ProsCons
                  title={t('editor.consequences.positive')}
                  lines={version.consequences.positive}
                  tone="bg-st-accepted"
                  boxed
                />
                <ProsCons
                  title={t('editor.consequences.negative')}
                  lines={version.consequences.negative}
                  tone="bg-st-rejected"
                  boxed
                />
                <ProsCons
                  title={t('editor.consequences.risks')}
                  lines={version.consequences.risks}
                  tone="bg-st-needs"
                  boxed
                />
              </div>
            </section>
          ) : null}

          <section aria-labelledby="related-title" className="grid gap-3 md:grid-cols-2">
            <h2 id="related-title" className="sr-only">
              {t('detail.technologies')}
            </h2>
            <RefBox icon={Layers} title={t('detail.technologies')}>
              {version.technologies.length === 0 ? (
                <p className="text-xs text-muted">{t('detail.none')}</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {version.technologies.map((tech) => (
                    <li key={tech.id}>
                      <Link
                        href={`/adrs?technologyId=${tech.id}&technologyName=${encodeURIComponent(tech.name)}&includeRetired=true`}
                        className="inline-flex rounded-full border bg-surface px-2.5 py-1 text-xs font-bold hover:border-primary hover:text-primary"
                      >
                        {tech.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </RefBox>
            <RefBox icon={GitBranch} title={t('detail.systems')}>
              {version.systems.length === 0 ? (
                <p className="text-xs text-muted">{t('detail.none')}</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {version.systems.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/adrs?systemId=${s.id}&systemName=${encodeURIComponent(s.name)}&includeRetired=true`}
                        className="inline-flex rounded-full border bg-surface px-2.5 py-1 text-xs font-bold hover:border-primary hover:text-primary"
                      >
                        {s.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </RefBox>
            <RefBox icon={Landmark} title={t('detail.grounds')} wide>
              {version.grounds.length === 0 ? (
                <p className="text-xs text-muted">{t('detail.none')}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {version.grounds.map((g) => (
                    <li key={g.citation}>
                      <Link
                        href={
                          g.kind === 'principle'
                            ? `/principles/${g.code}?v=${g.versionNo}`
                            : `/baselines/${g.code}?v=${g.versionNo}`
                        }
                        className="group flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2 py-1.5 text-sm hover:bg-surface"
                      >
                        <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                          {g.citation}
                        </span>
                        <span className="min-w-0 truncate font-medium">{g.technology ?? g.name}</span>
                        {g.level ? (
                          <span className={cn('text-xs font-bold', LEVEL_TONE[g.level])}>
                            {g.level in LEVEL_TONE ? tl(g.level as 'standard') : g.level}
                          </span>
                        ) : null}
                        {g.state !== 'current' ? (
                          <span className="text-xs font-medium text-st-needs">
                            {t(`detail.refState.${g.state}`)}
                          </span>
                        ) : null}
                        {g.latestVersionNo && g.latestVersionNo > g.versionNo ? (
                          <span className="text-xs text-muted">
                            {t('detail.latestRef', { version: g.latestVersionNo })}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </RefBox>
          </section>

          {version.supersedes.length > 0 || detail.supersededByOthers.length > 0 ? (
            <section aria-labelledby="chain-title" className="flex flex-col gap-3">
              <h2 id="chain-title" className="text-base font-black text-brand">
                {t('graph.chain')}
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                <RefBox icon={GitBranch} title={t('detail.supersedes')}>
                  <ChainList items={version.supersedes} empty={t('detail.none')} />
                </RefBox>
                <RefBox icon={ArrowRight} title={t('detail.supersededBy')}>
                  <ChainList items={detail.supersededByOthers} empty={t('detail.none')} />
                </RefBox>
              </div>
            </section>
          ) : null}

          <section aria-labelledby="links-title" className="border-t pt-6">
            <h2 id="links-title" className="text-base font-black text-brand">
              {t('detail.referencedBy')}
            </h2>
            {detail.referencedBy.length === 0 ? (
              <p className="mt-2 text-xs text-muted">{t('detail.none')}</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1.5">
                {detail.referencedBy.map((link) => (
                  <li key={link.citation} className="flex items-center gap-2 text-sm">
                    <span className="font-mono text-xs font-bold">{link.citation}</span>
                    <span className={cn('truncate', !link.accessible && 'text-muted italic')}>
                      {link.accessible ? link.title : t('graph.hidden')}
                    </span>
                    {link.needsReview ? <NeedsReviewBadge /> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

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

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <ReviewPanel area="adrs" version={version} divisionNames={divisionNames} />
          <ProvenanceNote code={code} versionNo={version.versionNo} />
          <section
            aria-labelledby="meta-title"
            className="flex flex-col gap-3 rounded-2xl border bg-surface p-5"
          >
            <h2 id="meta-title" className="text-base font-black text-brand">
              {tm('title')}
            </h2>
            <MetadataEditor
              detail={detail}
              editable={version.permissions.metadata}
              project={{
                current: detail.project,
                divisions: version.scope.kind === 'common' ? [] : (version.scope.codes ?? []),
              }}
            />
            {version.permissions.deprecate && isCurrent ? (
              <div className="border-t pt-3">
                <DeprecateDialog area="adrs" version={version} approved={version.status === 'approved'} />
              </div>
            ) : null}
            <p className="text-xs text-muted">
              {t('detail.owner')} <UserRef user={detail.owner} />
            </p>
            {version.author.id !== detail.owner.id ? (
              <p className="text-xs text-muted">
                {t('detail.author')} <UserRef user={version.author} />
              </p>
            ) : null}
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
                    href={`/adrs/${code}?v=${v.versionNo}`}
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
          <LinksPanel code={code} />
        </aside>
      </div>
    </main>
  )
}

function ProsCons({
  title,
  lines,
  tone,
  boxed,
}: {
  title: string
  lines: string[]
  tone: string
  boxed?: boolean
}) {
  if (lines.length === 0 && !boxed) return null
  return (
    <div className={cn(boxed && 'rounded-xl border bg-background p-4')}>
      <p className="text-xs font-bold text-muted">{title}</p>
      {lines.length === 0 ? (
        <p className="mt-1 text-xs text-muted">—</p>
      ) : (
        <ul className="mt-1 flex flex-col gap-1">
          {lines.map((line, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden className={cn('mt-[7px] size-1.5 shrink-0 rounded-full', tone)} />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function RefBox({
  icon: Icon,
  title,
  wide,
  children,
}: {
  icon: typeof Layers
  title: string
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-3 rounded-xl border bg-background p-4', wide && 'md:col-span-2')}>
      <div className="flex items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon aria-hidden strokeWidth={1.75} className="size-4" />
        </span>
        <h3 className="text-sm font-black text-brand">{title}</h3>
      </div>
      {children}
    </div>
  )
}

function ChainList({ items, empty }: { items: { code: string; title: string }[]; empty: string }) {
  if (items.length === 0) return <p className="text-xs text-muted">{empty}</p>
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.code}>
          <Link
            href={`/adrs/${item.code}`}
            className="group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface"
          >
            <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
              {item.code}
            </span>
            <span className="min-w-0 truncate font-medium">{item.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
