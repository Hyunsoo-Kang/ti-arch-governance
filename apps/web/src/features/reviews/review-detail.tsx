import type { Schemas } from '@tig/api-client'
import {
  Check,
  ExternalLink,
  GitCompare,
  History,
  Landmark,
  Layers,
  Link2,
  Minus,
  Pencil,
  Printer,
  Route,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Citation } from '@/shared/ui/citation'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { AnswerSummaryBar } from './checklist-answers'
import { FindingsPanel } from './findings-panel'
import { DiscardReviewDialog, ReviseReviewButton } from './review-actions'
import { ResultBadge, ReviewStatusBadge } from './review-badges'
import { ReviewApproval } from './review-approval'

type Detail = Schemas['ReviewDetailDto']
type Version = Schemas['ReviewVersionDto']
type Citation = Schemas['CitationDto']

export interface CommentSlot {
  code: string
  versionNo: number
  canWrite: boolean
  anchorAllLabel: string
  anchors: { value: string; label: string }[]
}

const ANSWER = {
  met: { icon: Check, tone: 'bg-st-accepted text-white' },
  unmet: { icon: X, tone: 'bg-st-rejected text-white' },
  na: { icon: Minus, tone: 'bg-muted text-white' },
} as const

/** 근거 인용 → 그 산출물 버전 주소 */
export function groundHref(g: Pick<Citation, 'code' | 'versionNo'>): string {
  const base = g.code.startsWith('PRN-')
    ? '/principles'
    : g.code.startsWith('BSL-')
      ? '/baselines'
      : g.code.startsWith('ADR-')
        ? '/adrs'
        : '/reviews'
  return `${base}/${g.code}?v=${g.versionNo}`
}

export const heroButton =
  'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'

/** 머리 영역 동작: 비교·게이트 현황·인쇄·재리뷰·폐기·편집 */
export async function ReviewHeroActions({ detail, versionNo }: { detail: Detail; versionNo: number }) {
  const t = await getTranslations('reviews.detail')
  const latest = detail.versions?.at(-1)?.versionNo
  const editable = (detail.permissions?.edit ?? false) && latest === versionNo
  return (
    <div className="flex flex-wrap gap-2">
      {(detail.versions?.length ?? 0) > 1 ? (
        <Button asChild variant="outline" className={heroButton}>
          <Link href={`/reviews/${detail.code}/compare`}>
            <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
            {t('compare')}
          </Link>
        </Button>
      ) : null}
      <Button asChild variant="outline" className={heroButton}>
        <Link
          href={`/systems/${detail.system.id}/reviews?cycle=${detail.cycle.id}&name=${encodeURIComponent(detail.system.name)}`}
        >
          <Route aria-hidden strokeWidth={1.75} className="size-4" />
          {t('gateStatus')}
        </Link>
      </Button>
      {detail.permissions?.export ? (
        <Button asChild variant="outline" className={heroButton}>
          <Link href={`/reviews/${detail.code}/print?v=${versionNo}`}>
            <Printer aria-hidden strokeWidth={1.75} className="size-4" />
            {t('print')}
          </Link>
        </Button>
      ) : null}
      {detail.permissions?.revise && latest === versionNo ? (
        <ReviseReviewButton code={detail.code} className={heroButton} />
      ) : null}
      {detail.permissions?.discard ? <DiscardReviewDialog code={detail.code} className={heroButton} /> : null}
      {editable ? (
        <Button asChild className="rounded-full">
          <Link href={`/reviews/${detail.code}/edit`}>
            <Pencil aria-hidden strokeWidth={1.75} className="size-4" />
            {t('edit')}
          </Link>
        </Button>
      ) : null}
    </div>
  )
}

/**
 * 리뷰 상세 본문(005 FR-032): 상태·결과·결재 진행, 설계 요약·기술·근거·첨부, 체크리스트 응답, 지적사항, 버전 이력, 댓글.
 * `version`은 보여 줄 버전(상세 = 승인본 또는 최신, `/v/{n}` = 그 버전).
 */
export async function ReviewDetailView({
  detail,
  version,
  meId,
  comments,
}: {
  detail: Detail
  version: Version
  meId: string
  /** 댓글 구역(features 경계 — 페이지가 `CommentThread`를 넘긴다) */
  comments: (props: CommentSlot) => ReactNode
}) {
  const t = await getTranslations('reviews.detail')
  const ta = await getTranslations('reviews.answer')
  const citation = `${version.code}@v${version.versionNo}`
  const latest = detail.versions?.at(-1)
  const isLatest = latest?.versionNo === version.versionNo
  const byNo = new Map(version.body.answers.map((a) => [a.itemNo, a]))
  const summary = version.answerSummary
  const retired = version.grounds.filter((g) => g.retired)
  const needsReviewCauses =
    retired.length > 0
      ? retired.map((g) => t('needsReview.cause', { label: g.label, title: g.title ?? '' }))
      : [t('needsReview.unknownCause')]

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
                href={`/reviews/${detail.code}/v/${latest.versionNo}`}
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
              causes={needsReviewCauses}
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

        <section aria-labelledby="refs-title" className="grid gap-3 md:grid-cols-2">
          <h2 id="refs-title" className="sr-only">
            {t('technologies')}
          </h2>
          <RefBox icon={Layers} title={t('technologies')}>
            {version.technologies.length === 0 ? (
              <p className="text-xs text-muted">{t('none')}</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {version.technologies.map((tech) => (
                  <li
                    key={tech.id}
                    className="inline-flex rounded-full border bg-surface px-2.5 py-1 text-xs font-bold"
                  >
                    {tech.name}
                  </li>
                ))}
              </ul>
            )}
          </RefBox>
          <RefBox icon={Link2} title={t('links')}>
            {version.body.links.length === 0 ? (
              <p className="text-xs text-muted">{t('none')}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {version.body.links.map((l) => (
                  <li key={l.url}>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-bold text-link underline-offset-2 hover:underline"
                    >
                      {l.name || l.url}
                      <ExternalLink aria-hidden className="size-3.5" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </RefBox>
          <RefBox icon={Landmark} title={t('grounds')} wide>
            <GroundList grounds={version.grounds} empty={t('none')} retiredLabel={t('retired')} />
          </RefBox>
        </section>

        <section aria-labelledby="answers-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="answers-title" className="text-base font-black text-brand">
              {t('checklist')}
            </h2>
            <div className="w-full max-w-xs">
              <AnswerSummaryBar summary={summary} />
            </div>
          </div>
          <ol className="flex flex-col divide-y rounded-2xl border bg-surface">
            {version.checklist.items.map((item) => {
              const a = byNo.get(item.no)
              const meta = a?.answer ? ANSWER[a.answer] : null
              const Icon = meta?.icon
              return (
                <li key={item.no} id={`item-${item.no}`} className="flex gap-3 p-4">
                  <span
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-full text-xs font-black',
                      meta ? meta.tone : 'bg-surface-2 text-muted ring-1 ring-inset ring-muted/30',
                    )}
                    title={a?.answer ? ta(a.answer) : ta('none')}
                  >
                    {Icon ? <Icon aria-hidden className="size-4" strokeWidth={3} /> : item.no}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">
                      <span className="mr-1.5 text-muted tabular-nums">#{item.no}</span>
                      {item.question}
                      {item.required ? <span className="ml-1 text-danger">*</span> : null}
                      {item.groundChanged ? (
                        <span className="ml-2 rounded-full bg-st-needs/14 px-2 py-0.5 text-[11px] font-bold text-st-needs">
                          {t('groundChanged')}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-muted">
                      {a?.answer ? ta(a.answer) : ta('none')}
                    </p>
                    {a?.note ? <p className="mt-1.5 text-sm whitespace-pre-wrap">{a.note}</p> : null}
                    {(a?.evidence.length ?? 0) > 0 || item.grounds.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        {a?.evidence.map((l) => (
                          <a
                            key={l.url}
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-link hover:underline"
                          >
                            <Link2 aria-hidden className="size-3" />
                            {l.name || l.url}
                          </a>
                        ))}
                        {item.grounds.map((g) => (
                          <Link
                            key={g.label}
                            href={groundHref(g)}
                            className="font-mono text-muted hover:text-primary"
                          >
                            {g.label}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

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

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
        <section
          aria-labelledby="meta-title"
          className="flex flex-col gap-2 rounded-2xl border bg-surface p-5 text-sm"
        >
          <h2 id="meta-title" className="sr-only">
            {t('owner')}
          </h2>
          <MetaRow label={t('system')}>{detail.system.name}</MetaRow>
          <MetaRow label={t('cycle')}>{detail.cycle.label ?? detail.cycle.name}</MetaRow>
          <MetaRow label={t('gate')}>{detail.gate.name}</MetaRow>
          {detail.owner ? (
            <MetaRow label={t('owner')}>
              <UserRef user={detail.owner} />
            </MetaRow>
          ) : null}
        </section>
        <section
          aria-labelledby="history-title"
          className="flex flex-col gap-2 rounded-2xl border bg-surface p-5"
        >
          <h2 id="history-title" className="flex items-center gap-2 text-base font-black text-brand">
            <History aria-hidden className="size-4" />
            {t('versions')}
          </h2>
          <ol className="relative flex flex-col gap-1 pl-4">
            <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-px bg-surface-2" />
            {[...(detail.versions ?? [])].reverse().map((v) => {
              const here = v.versionNo === version.versionNo
              return (
                <li key={v.versionNo} className="relative">
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-3 -left-4 size-[11px] rounded-full border-2 border-surface',
                      v.status === 'approved'
                        ? 'bg-st-accepted'
                        : v.status === 'in_review'
                          ? 'bg-st-review'
                          : v.status === 'rejected'
                            ? 'bg-st-rejected'
                            : 'bg-muted/50',
                    )}
                  />
                  <Link
                    href={`/reviews/${detail.code}/v/${v.versionNo}`}
                    aria-current={here ? 'page' : undefined}
                    className={cn(
                      'flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-background hover:text-primary',
                      here && 'bg-background font-bold',
                    )}
                  >
                    <span className="font-mono text-xs">{`v${v.versionNo}`}</span>
                    <ReviewStatusBadge status={v.status} />
                    {v.approvedAt ? (
                      <span className="text-xs text-muted">{formatKstDate(v.approvedAt)}</span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      </aside>
    </div>
  )
}

function GroundList({
  grounds,
  empty,
  retiredLabel,
}: {
  grounds: Citation[]
  empty: string
  retiredLabel: string
}) {
  if (grounds.length === 0) return <p className="text-xs text-muted">{empty}</p>
  return (
    <ul className="flex flex-col gap-1">
      {grounds.map((g) => (
        <li key={g.label}>
          <Link
            href={groundHref(g)}
            className="group flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2 py-1.5 text-sm hover:bg-surface"
          >
            <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">{g.label}</span>
            {g.title ? <span className="min-w-0 truncate font-medium">{g.title}</span> : null}
            {g.retired ? <span className="text-xs font-bold text-st-needs">{retiredLabel}</span> : null}
          </Link>
        </li>
      ))}
    </ul>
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
  children: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-2 rounded-2xl border bg-background p-4', wide && 'md:col-span-2')}>
      <h3 className="flex items-center gap-1.5 text-xs font-black text-muted">
        <Icon aria-hidden className="size-3.5" />
        {title}
      </h3>
      {children}
    </div>
  )
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className="text-xs font-bold text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-bold">{children}</span>
    </p>
  )
}
