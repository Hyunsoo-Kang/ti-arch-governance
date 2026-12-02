import {
  Archive,
  CircleDot,
  FileText,
  GitBranch,
  GitCompare,
  History,
  Layers,
  Lightbulb,
  Link2,
  Network,
  Pencil,
  Printer,
  ShieldAlert,
  Undo2,
} from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { AdminHeading } from '../../admin/admin-heading'
import { ReturnProposalDialog, SupersedeButton, TakeoverButton } from '@/features/adrs/adr-actions'
import {
  Consequences,
  DecisionLead,
  FactStrip,
  GroundChips,
  LEVEL_TONE,
  OptionsMatrix,
  SectionHead,
  SupersedeChain,
  stagger,
} from '@/features/adrs/adr-record'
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

const VERSION_DOT: Record<string, string> = {
  draft: 'bg-st-draft',
  in_review: 'bg-st-review',
  approved: 'bg-st-accepted',
  rejected: 'bg-st-rejected',
  superseded: 'bg-st-superseded',
  deprecated: 'bg-st-deprecated',
}

const notice = 'flex items-start gap-2 rounded-xl px-4 py-2.5 text-sm'
const linkCls = 'font-bold text-link underline-offset-4 hover:underline'
const panel = 'flex flex-col gap-3 rounded-2xl bg-surface p-5'
const chip =
  'inline-flex items-center rounded-full bg-background px-2.5 py-1 text-xs font-bold shadow-[0_0_0_1px_var(--border)] transition-colors hover:text-primary hover:shadow-[0_0_0_1px_var(--primary)]'

/**
 * ADR 상세(004 FR-018): 결정 기록으로 읽는다. 머리(상태·요약 줄) → 결정(이유·동인) → 배경 →
 * 대안 비교표 → 결과 → 근거 → 대체 사슬 → 댓글. 옆 칸(고정): 검토·버전 이력·연결·분류
 */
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
  const supersededBy =
    version.supersededBy ?? (detail.supersededBy ? { code: detail.supersededBy, title: '' } : null)
  // 이 ADR이 대체한 결정: 이 버전이 선언한 것 + 승인으로 실제 대체된 것(중복 없이)
  const before = [
    ...version.supersedes.map((s) => ({ code: s.code, title: s.title })),
    ...detail.supersededByOthers,
  ].filter((item, i, all) => all.findIndex((x) => x.code === item.code) === i)
  const heroButton = 'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'
  const history = [...detail.versions].reverse()

  return (
    <main>
      <AdminHeading
        eyebrow={version.citation}
        image={HERO.adrDetail}
        compact
        wrapTitle
        title={version.title}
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
      <div className="grid gap-8 px-4 pt-3 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
        <article className="flex min-w-0 flex-col gap-8">
          <header className="m-fade-up flex flex-col gap-3" style={stagger(0)}>
            <div className="flex flex-wrap items-center gap-2">
              <Citation citation={version.citation} copyText={`${version.citation} ${version.title}`} />
              <AdrStatusBadge
                status={version.displayStatus}
                supersededBy={supersededBy?.code ?? null}
                className="px-2.5 py-1 text-sm font-bold"
              />
              {version.needsReview ? <NeedsReviewBadge /> : null}
            </div>
            <FactStrip
              area={version.area}
              scope={scopeLabel}
              project={detail.project}
              decidedAt={version.approvedAt ? formatKstDate(version.approvedAt) : null}
              owner={<UserRef user={detail.owner} />}
              versions={
                <span className="flex flex-wrap items-center gap-1">
                  {detail.versions.map((v) => {
                    const on = v.versionNo === version.versionNo
                    return (
                      <Link
                        key={v.versionNo}
                        href={`/adrs/${code}?v=${v.versionNo}`}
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
              }
            />
            {supersededBy ? (
              <p role="status" className={cn(notice, 'bg-st-superseded/10')}>
                <GitBranch aria-hidden className="mt-0.5 size-4 shrink-0 text-st-superseded" />
                <span>
                  {t('detail.superseded', { code: supersededBy.code })}{' '}
                  <Link href={`/adrs/${supersededBy.code}`} className={linkCls}>
                    {supersededBy.code}
                    {supersededBy.title ? ` ${supersededBy.title}` : ''}
                  </Link>
                </span>
              </p>
            ) : detail.lifecycle === 'deprecated' ? (
              <p role="status" className={cn(notice, 'bg-surface text-muted')}>
                <Archive aria-hidden className="mt-0.5 size-4 shrink-0" />
                {t('detail.deprecated')}
              </p>
            ) : null}
            {!isCurrent && version.latestApprovedVersionNo && version.status === 'superseded' ? (
              <p role="status" className={cn(notice, 'bg-st-needs/10')}>
                <History aria-hidden className="mt-0.5 size-4 shrink-0 text-st-needs" />
                <span>
                  {t('detail.supersededVersion')}{' '}
                  <Link href={`/adrs/${code}`} className={linkCls}>
                    {t('detail.latest', { versionNo: version.latestApprovedVersionNo })}
                  </Link>
                </span>
              </p>
            ) : null}
            {detail.openDraftVersionNo && version.versionNo !== detail.openDraftVersionNo ? (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Pencil aria-hidden className="size-3.5" />
                <Link href={`/adrs/${code}?v=${detail.openDraftVersionNo}`} className={linkCls}>
                  {t('detail.openDraft', { versionNo: detail.openDraftVersionNo })}
                </Link>
              </p>
            ) : null}
            {version.proposal ? (
              <div className={cn(notice, 'flex-wrap items-center bg-st-waiver/10 text-st-waiver')}>
                <Lightbulb aria-hidden className="size-4 shrink-0" />
                <span className="min-w-0 flex-1">{t('editor.proposal.waiting')}</span>
                {version.permissions.returnProposal ? <ReturnProposalDialog code={code} /> : null}
              </div>
            ) : null}
          </header>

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

          {version.exception ? (
            <section
              aria-labelledby="exception-title"
              className="m-fade-up flex flex-col gap-2 rounded-2xl bg-st-needs/8 p-5"
              style={stagger(1)}
            >
              <h2 id="exception-title" className="flex items-center gap-2 text-sm font-black text-st-needs">
                <ShieldAlert aria-hidden className="size-4" />
                {t('detail.exception')}
              </h2>
              <p className="text-xs text-muted">{t('detail.exceptionLead')}</p>
              <p className="text-sm whitespace-pre-wrap">{version.exception.reason}</p>
              <ul className="flex flex-wrap gap-1.5 text-xs">
                {version.exception.conflicts.map((c) => (
                  <li
                    key={`${c.citation}-${c.technology}`}
                    className="inline-flex flex-wrap items-center gap-x-2 rounded-lg bg-background px-2.5 py-1.5"
                  >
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

          <section
            aria-labelledby="context-title"
            className="m-fade-up flex flex-col gap-2"
            style={stagger(2)}
          >
            <SectionHead id="context-title" icon={FileText} title={t('detail.context')} />
            {version.context.trim() ? (
              <Markdown source={version.context} className="max-w-[72ch]" />
            ) : (
              <p className="text-sm text-muted">{t('detail.none')}</p>
            )}
          </section>

          <OptionsMatrix version={version} />
          <Consequences version={version} />
          <GroundChips grounds={version.grounds} />
          <SupersedeChain
            code={version.citation}
            title={version.title}
            before={before}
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
                        href={`/adrs/${code}?v=${v.versionNo}`}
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
                href={`/adrs/${code}/compare`}
                className="inline-flex items-center gap-1.5 self-start text-xs font-bold text-link hover:underline"
              >
                <GitCompare aria-hidden className="size-3.5" />
                {t('detail.compare')}
              </Link>
            ) : null}
          </section>

          <section aria-labelledby="relations-title" className={panel}>
            <h2 id="relations-title" className="flex items-center gap-2 text-base font-black text-brand">
              <Link2 aria-hidden className="size-4" />
              {t('detail.relations')}
            </h2>
            <RelationGroup icon={GitBranch} title={t('detail.systems')} empty={t('detail.none')}>
              {version.systems.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/adrs?systemId=${s.id}&systemName=${encodeURIComponent(s.name)}&includeRetired=true`}
                    className={chip}
                  >
                    {s.name}
                  </Link>
                </li>
              ))}
            </RelationGroup>
            <RelationGroup icon={Layers} title={t('detail.technologies')} empty={t('detail.none')}>
              {version.technologies.map((tech) => (
                <li key={tech.id}>
                  <Link
                    href={`/adrs?technologyId=${tech.id}&technologyName=${encodeURIComponent(tech.name)}&includeRetired=true`}
                    className={chip}
                  >
                    {tech.name}
                  </Link>
                </li>
              ))}
            </RelationGroup>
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
                        {link.accessible ? link.title : t('graph.hidden')}
                      </span>
                      {link.needsReview ? <NeedsReviewBadge /> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link
              href={`/adrs/${code}/graph`}
              className="inline-flex items-center gap-1.5 self-start text-xs font-bold text-link hover:underline"
            >
              <Network aria-hidden className="size-3.5" />
              {t('detail.graph')}
            </Link>
          </section>

          <section aria-labelledby="meta-title" className={panel}>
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

function RelationGroup({
  icon: Icon,
  title,
  empty,
  children,
}: {
  icon: typeof Layers
  title: string
  empty: string
  children: React.ReactNode[]
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-1.5 text-xs font-bold text-muted">
        <Icon aria-hidden className="size-3.5" />
        {title}
        <span className="font-mono">{children.length}</span>
      </h3>
      {children.length === 0 ? (
        <p className="text-xs text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">{children}</ul>
      )}
    </div>
  )
}
