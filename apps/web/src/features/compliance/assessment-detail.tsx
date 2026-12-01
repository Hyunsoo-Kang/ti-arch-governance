import type { Schemas } from '@tig/api-client'
import {
  BadgeCheck,
  ClipboardCheck,
  Gavel,
  GitCompare,
  History,
  Layers,
  Link2,
  Printer,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatKstDateTime } from '@/shared/lib/datetime'
import { NeedsReviewPanel } from '@/shared/review/needs-review-panel'
import { Button } from '@/shared/ui/button'
import { NeedsReviewBadge } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { ActionsPanel } from './actions-panel'
import { DiscardAssessmentDialog, ReassignButton, ReviseAssessmentButton } from './assessment-actions'
import { CitationChips } from './citation-chips'
import { AssessmentCitation, CopyCitationButton } from './citation-copy'
import { itemCitation } from './citation-text'
import { AssessmentApproval } from './decision-panel'
import { GradeBadge, JUDGMENT_TONE, type JudgmentValue, StageBadge } from './detail-badges'
import { CountsBar, ReadinessPanel } from './readiness-panel'
import { ScoreDial } from './score-dial'

type Detail = Schemas['AssessmentDetailDto']
type Version = Schemas['AssessmentVersionDto']
type Item = Schemas['AssessmentItemDto']
type Ground = Schemas['CmpGroundDto']

/** 평가 상세의 댓글 구역(features 경계 — 페이지가 `CommentThread`를 넘긴다) */
export interface AssessmentCommentSlot {
  code: string
  versionNo: number
  canWrite: boolean
  anchorAllLabel: string
  anchors: { value: string; label: string }[]
}

const SELF_TONE = {
  met: 'text-st-accepted',
  unmet: 'text-st-rejected',
  na: 'text-muted',
} as const

/** 근거 인용 → 그 산출물 버전 주소 */
function groundHref(g: Pick<Ground, 'code' | 'versionNo'>): string {
  const base = g.code.startsWith('PRN-')
    ? '/principles'
    : g.code.startsWith('BSL-')
      ? '/baselines'
      : g.code.startsWith('ADR-')
        ? '/adrs'
        : g.code.startsWith('REV-')
          ? '/reviews'
          : '/compliance'
  return `${base}/${g.code}?v=${g.versionNo}`
}

/** "ADR-0046@v2" → ADR 버전 주소 */
function adrHref(citation: string): string | null {
  const m = /^(ADR-\d+)@v(\d+)/.exec(citation.trim())
  return m?.[1] && m[2] ? `/adrs/${m[1]}?v=${m[2]}` : null
}

export const heroButton =
  'rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20'

/** 머리 영역 동작: 비교·인쇄·재평가·폐기·자가 점검·판정 */
export async function AssessmentHeroActions({ detail, versionNo }: { detail: Detail; versionNo: number }) {
  const t = await getTranslations('compliance.detail')
  const latest = detail.latestVersionNo ?? detail.versions?.at(-1)?.versionNo
  const p = detail.permissions
  return (
    <div className="flex flex-wrap gap-2">
      {(detail.versions?.length ?? 0) > 1 ? (
        <Button asChild variant="outline" className={heroButton}>
          <Link href={`/compliance/${detail.code}/compare`}>
            <GitCompare aria-hidden strokeWidth={1.75} className="size-4" />
            {t('compare')}
          </Link>
        </Button>
      ) : null}
      {p?.export ? (
        <Button asChild variant="outline" className={heroButton}>
          <Link href={`/compliance/${detail.code}/print?v=${versionNo}`}>
            <Printer aria-hidden strokeWidth={1.75} className="size-4" />
            {t('print')}
          </Link>
        </Button>
      ) : null}
      {p?.revise && latest === versionNo ? (
        <ReviseAssessmentButton code={detail.code} className={heroButton} />
      ) : null}
      {p?.discard ? <DiscardAssessmentDialog code={detail.code} className={heroButton} /> : null}
      {p?.selfCheck ? (
        <Button
          asChild
          variant={p.judge ? 'outline' : 'primary'}
          className={cn('rounded-full', p.judge && heroButton)}
        >
          <Link href={`/compliance/${detail.code}/self-check`}>
            <ClipboardCheck aria-hidden strokeWidth={1.75} className="size-4" />
            {t('openSelfCheck')}
          </Link>
        </Button>
      ) : null}
      {p?.judge ? (
        <Button asChild className="rounded-full">
          <Link href={`/compliance/${detail.code}/judge`}>
            <Gavel aria-hidden strokeWidth={1.75} className="size-4" />
            {t('openJudge')}
          </Link>
        </Button>
      ) : null}
    </div>
  )
}

/**
 * 평가 상세 본문(006 FR-042): 맨 위 준수율 다이얼·등급·상태·결재 진행·재검토 필요, 그 아래 항목별 자가 점검·판정·근거·증빙,
 * 기준선 대조 항목, 사용 기술, 예외, 시정 조치, 버전 이력, 댓글.
 * `version`은 보여 줄 버전(상세 = 승인본 또는 최신, `/v/{n}` = 그 버전). `latest`는 보이는 버전이 최신이 아닐 때의 최신 버전
 * (시정 조치 관련 항목 후보를 최신 판정에서 고른다).
 */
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
  /** 상세 기본 주소(`/compliance/{code}`)면 true — 결재 구역은 최신 버전 기준으로 늘 보인다 */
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
  const score = version.score
  const selfState = version.selfCheck

  return (
    <div className="grid gap-8 px-4 pt-2 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8">
      <article className="flex min-w-0 flex-col gap-8">
        <section
          aria-labelledby="cmp-score-title"
          className="relative flex flex-col gap-6 overflow-hidden rounded-2xl border bg-surface p-6 sm:flex-row sm:items-center"
        >
          <h2 id="cmp-score-title" className="sr-only">
            {t('score')}
          </h2>
          <ScoreDial rate={score.rate} grade={score.grade} passThreshold={score.passThreshold} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <AssessmentCitation code={version.code} versionNo={version.versionNo} title={version.title} />
              <StageBadge stage={version.status} />
              <GradeBadge grade={score.grade} />
              {version.needsReviewSince ? <NeedsReviewBadge /> : null}
              {detail.actionsDone ? (
                <a
                  href="#actions"
                  className="inline-flex items-center gap-1 rounded-full bg-st-accepted/12 px-2 py-0.5 text-xs font-black text-st-accepted"
                >
                  <BadgeCheck aria-hidden className="size-3.5" />
                  {t('actionsDone')}
                </a>
              ) : null}
            </div>
            <p className="text-sm leading-relaxed text-muted">
              {approvedLike ? t('scoreApproved') : score.rate === null ? t('scoreNone') : t('scorePreview')}
              {detail.exceptionCount > 0 && approvedLike
                ? ` ${t('exceptionsIncluded', { n: detail.exceptionCount })}`
                : ''}
            </p>
            <CountsBar counts={score.counts} />
          </div>
        </section>

        {latestNo !== version.versionNo ? (
          <p
            role="status"
            className="-mt-4 rounded-xl border border-st-review/40 bg-st-review/6 px-4 py-2.5 text-sm"
          >
            {t('newerVersion', { versionNo: latestNo })}{' '}
            <Link
              href={`/compliance/${detail.code}/v/${latestNo}`}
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

        <section aria-labelledby="cmp-tech-title" className="grid gap-3 md:grid-cols-2">
          <RefBox icon={Layers} title={t('technologies')} headingId="cmp-tech-title">
            {version.technologies.length === 0 ? (
              <p className="text-xs text-muted">{t('none')}</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {version.technologies.map((tech) => (
                  <li
                    key={tech.id}
                    title={tech.from ?? undefined}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-2.5 py-1 text-xs font-bold"
                  >
                    {tech.name}
                    <span className="font-medium text-muted">
                      {t(`techSource.${tech.source}`)}
                      {tech.from ? ` · ${tech.from}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {version.removedTechnologies.length > 0 ? (
              <div className="mt-2 flex flex-col gap-1">
                <h4 className="text-[11px] font-black text-muted">{t('removedTechnologies')}</h4>
                <ul className="flex flex-col gap-1 text-xs">
                  {version.removedTechnologies.map((tech) => (
                    <li key={tech.id}>
                      <span className="font-bold line-through decoration-muted/60">{tech.name}</span>
                      <span className="text-muted"> · {tech.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </RefBox>
          <RefBox icon={ShieldCheck} title={t('exceptions')}>
            {(detail.exceptions?.length ?? 0) === 0 ? (
              <p className="text-xs text-muted">{t('exceptionsNone')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {detail.exceptions?.map((e) => {
                  const href = e.adr ? adrHref(e.adr) : null
                  return (
                    <li key={`${e.versionNo ?? 0}:${e.itemKey}`} className="flex flex-col gap-0.5 text-xs">
                      <span className="flex flex-wrap items-center gap-2">
                        <a
                          href={`#item-${e.itemKey}`}
                          className="font-mono font-bold text-brand hover:underline"
                        >
                          {e.itemKey}
                        </a>
                        {e.kind === 'adr' && e.adr ? (
                          href ? (
                            <Link href={href} className="font-mono text-link hover:underline">
                              {e.adr}
                            </Link>
                          ) : (
                            <span className="font-mono">{e.adr}</span>
                          )
                        ) : (
                          <span className="font-bold text-muted">{t('exceptionOwn')}</span>
                        )}
                        <span
                          className={cn(
                            'rounded-full px-1.5 py-0.5 text-[10px] font-black',
                            !e.valid
                              ? 'bg-st-rejected/12 text-st-rejected'
                              : e.expiringSoon
                                ? 'bg-st-needs/14 text-st-needs'
                                : 'bg-st-waiver/12 text-st-waiver',
                          )}
                        >
                          {!e.valid ? t('expired') : e.expiringSoon ? t('expiringSoon') : t('valid')}
                        </span>
                      </span>
                      {e.reason ? <span className="text-foreground/80">{e.reason}</span> : null}
                      {e.expiresOn ? (
                        <span className="text-muted tabular-nums">
                          {t('expiresOn', { date: formatKstDate(e.expiresOn) })}
                        </span>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </RefBox>
        </section>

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
        <section
          aria-labelledby="cmp-meta-title"
          className="flex flex-col gap-2 rounded-2xl border bg-surface p-5 text-sm"
        >
          <h2 id="cmp-meta-title" className="sr-only">
            {t('meta')}
          </h2>
          <MetaRow label={t('system')}>
            {detail.system.name}
            {detail.system.originalName ? (
              <span className="ml-1 text-xs font-medium text-muted">({detail.system.originalName})</span>
            ) : null}
          </MetaRow>
          <MetaRow label={t('division')}>{detail.system.division}</MetaRow>
          <MetaRow label={t('campaign')}>{detail.campaign?.name ?? t('adhoc')}</MetaRow>
          {detail.campaign ? (
            <MetaRow label={t('dueOn')}>
              <span className={cn(detail.overdue && 'text-st-rejected')}>
                {formatKstDate(detail.campaign.dueOn)}
                {detail.overdue ? ` · ${t('overdue')}` : ''}
              </span>
            </MetaRow>
          ) : null}
          <MetaRow label={t('templateLabel')}>
            {`${version.template.name} v${version.template.versionNo}`}
          </MetaRow>
          <div className="my-1 h-px bg-surface-2" />
          {detail.assessor ? (
            <MetaRow label={t('assessor')}>
              <UserRef user={detail.assessor} />
            </MetaRow>
          ) : null}
          <MetaRow label={t('selfChecker')}>
            {detail.selfChecker ? <UserRef user={detail.selfChecker} /> : t('noSelfChecker')}
          </MetaRow>
          {selfState.required || selfState.submittedAt ? (
            <MetaRow label={t('selfCheckState')}>
              {selfState.submittedAt ? (
                <span title={formatKstDateTime(selfState.submittedAt)}>
                  {t('submitted', { date: formatKstDate(selfState.submittedAt) })}
                </span>
              ) : (
                <span className="text-st-needs">{t('notSubmitted')}</span>
              )}
            </MetaRow>
          ) : null}
          {p?.reassign && detail.assessor ? (
            <ReassignButton
              code={detail.code}
              systemId={detail.system.id}
              assessor={detail.assessor}
              selfChecker={detail.selfChecker ?? null}
            />
          ) : null}
        </section>

        <section
          aria-labelledby="cmp-history-title"
          className="flex flex-col gap-2 rounded-2xl border bg-surface p-5"
        >
          <h2 id="cmp-history-title" className="flex items-center gap-2 text-base font-black text-brand">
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
                        : v.status === 'waived'
                          ? 'bg-st-waiver'
                          : v.status === 'in_review' || v.status === 'self_submitted'
                            ? 'bg-st-review'
                            : v.status === 'rejected'
                              ? 'bg-st-rejected'
                              : 'bg-muted/50',
                    )}
                  />
                  <Link
                    href={`/compliance/${detail.code}/v/${v.versionNo}`}
                    aria-current={here ? 'page' : undefined}
                    className={cn(
                      'flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-background hover:text-primary',
                      here && 'bg-background font-bold',
                    )}
                  >
                    <span className="font-mono text-xs">{`v${v.versionNo}`}</span>
                    <StageBadge stage={v.status} />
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

/** 항목 판정 범례 */
async function Legend() {
  const t = await getTranslations('compliance.detail.judgment')
  const values: JudgmentValue[] = ['compliant', 'noncompliant', 'exception', 'na']
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted" aria-label={t('legend')}>
      {values.map((v) => (
        <li key={v} className="inline-flex items-center gap-1">
          <span aria-hidden className={cn('size-2 rounded-full', JUDGMENT_TONE[v].split(' ')[0])} />
          {t(v)}
        </li>
      ))}
    </ul>
  )
}

async function ItemList({ items, code, versionNo }: { items: Item[]; code: string; versionNo: number }) {
  const t = await getTranslations('compliance.detail')
  if (items.length === 0) return <p className="text-sm text-muted">{t('none')}</p>
  return (
    <ol className="flex flex-col divide-y rounded-2xl border bg-surface">
      {items.map((item) => (
        <ItemRow key={item.key} item={item} code={code} versionNo={versionNo} />
      ))}
    </ol>
  )
}

/**
 * 항목 한 줄: 왼쪽 키 표식(판정 색), 질문·근거, 자가 점검과 판정을 나란히, 차이 표시, 예외.
 */
async function ItemRow({ item, code, versionNo }: { item: Item; code: string; versionNo: number }) {
  const t = await getTranslations('compliance.detail')
  const tj = await getTranslations('compliance.detail.judgment')
  const ts = await getTranslations('compliance.detail.self')
  const tl = await getTranslations('compliance.detail.level')
  const value = item.judgment.value
  const answer = item.self.answer
  const exceptionHref = item.exception?.adr ? adrHref(item.exception.adr) : null
  return (
    <li id={`item-${item.key}`} className="flex scroll-mt-24 gap-4 p-4 target:bg-primary/5">
      <span className="flex w-14 shrink-0 flex-col items-center gap-1.5">
        <span
          className={cn(
            'grid h-7 min-w-11 place-items-center rounded-full px-2 font-mono text-[11px] font-black',
            value ? JUDGMENT_TONE[value] : 'bg-surface-2 text-muted ring-1 ring-inset ring-muted/30',
          )}
        >
          {item.key}
        </span>
        <CopyCitationButton text={itemCitation(code, versionNo, item.key)} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="text-sm font-bold">
            {item.kind === 'baseline' && item.technology ? (
              <span className="mr-1.5 text-brand">{item.technology.name}</span>
            ) : null}
            {item.question}
            {item.required ? (
              <span className="ml-1 text-danger" title={t('required')}>
                *
              </span>
            ) : null}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            {item.area ? (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 font-bold text-muted">{item.area}</span>
            ) : null}
            {item.level ? (
              <span className="rounded-full bg-st-rejected/12 px-2 py-0.5 font-bold text-st-rejected">
                {tl(item.level)}
                {item.versionLabel ? ` · ${item.versionLabel}` : ''}
              </span>
            ) : null}
            {item.evidenceRequired ? (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 font-bold text-muted">
                {t('evidenceRequired')}
              </span>
            ) : null}
            {item.groundChanged ? (
              <span className="rounded-full bg-st-needs/14 px-2 py-0.5 font-bold text-st-needs">
                {t('groundChanged')}
              </span>
            ) : null}
            {item.prefill ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold',
                  item.prefill.expired ? 'bg-st-rejected/10 text-st-rejected' : 'bg-link/10 text-link',
                )}
              >
                <Sparkles aria-hidden className="size-3" />
                {item.prefill.expired
                  ? t('prefillExpired', { from: item.prefill.from })
                  : t('prefill', { from: item.prefill.from })}
              </span>
            ) : null}
            {item.grounds.map((g) => (
              <Link
                key={g.label}
                href={groundHref(g)}
                title={g.title ?? undefined}
                className={cn(
                  'font-mono text-muted hover:text-primary',
                  g.retired && 'text-st-needs line-through',
                )}
              >
                {g.label}
              </Link>
            ))}
            {item.adrCandidate ? (
              <span className="text-muted">{t('adrCandidate', { adr: item.adrCandidate })}</span>
            ) : null}
          </div>
        </div>

        <div className="relative grid gap-3 sm:grid-cols-2">
          {item.differs ? (
            <span
              className="absolute -top-2 left-1/2 z-10 hidden -translate-x-1/2 rounded-full bg-st-needs px-2 py-0.5 text-[10px] font-black whitespace-nowrap text-white shadow-card sm:inline"
              aria-hidden
            >
              {t('differs')}
            </span>
          ) : null}
          <div
            className={cn(
              'flex flex-col gap-1.5 rounded-xl border bg-background p-3',
              item.differs && 'border-st-needs/50',
            )}
          >
            <span className="text-[11px] font-black text-muted">{t('selfCheck')}</span>
            <span className={cn('text-sm font-bold', answer ? SELF_TONE[answer] : 'text-muted')}>
              {answer ? ts(answer) : ts('none')}
            </span>
            {item.self.note ? <p className="text-sm whitespace-pre-wrap">{item.self.note}</p> : null}
            {item.self.links.length > 0 ? (
              <span className="flex flex-wrap gap-2 text-xs">
                {item.self.links.map((l) => (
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
              </span>
            ) : null}
            {item.self.citations.length > 0 ? <CitationChips citations={item.self.citations} /> : null}
          </div>
          <div
            className={cn(
              'flex flex-col gap-1.5 rounded-xl border bg-background p-3',
              item.differs && 'border-st-needs/50',
            )}
          >
            <span className="text-[11px] font-black text-muted">{t('judgmentLabel')}</span>
            <span className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-black',
                  value ? JUDGMENT_TONE[value] : 'bg-surface-2 text-muted',
                )}
              >
                {value ? tj(value) : tj('none')}
              </span>
              {item.differs ? (
                <span className="text-[11px] font-bold text-st-needs sm:sr-only">{t('differs')}</span>
              ) : null}
            </span>
            {item.judgment.note ? <p className="text-sm whitespace-pre-wrap">{item.judgment.note}</p> : null}
            {item.judgment.citations.length > 0 ? (
              <CitationChips citations={item.judgment.citations} />
            ) : null}
          </div>
        </div>

        {item.exception ? (
          <div className="flex flex-wrap items-start gap-2 rounded-xl border border-st-waiver/40 bg-st-waiver/6 px-3 py-2 text-xs">
            <ShieldCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-st-waiver" />
            <span className="font-black text-st-waiver">{t('exception')}</span>
            {item.exception.kind === 'adr' && item.exception.adr ? (
              exceptionHref ? (
                <Link href={exceptionHref} className="font-mono font-bold text-link hover:underline">
                  {item.exception.adr}
                </Link>
              ) : (
                <span className="font-mono font-bold">{item.exception.adr}</span>
              )
            ) : (
              <span className="min-w-0 flex-1 whitespace-pre-wrap">{item.exception.reason}</span>
            )}
            {item.exception.expiresOn ? (
              <span className="ml-auto text-muted tabular-nums">
                {t('expiresOn', { date: formatKstDate(item.exception.expiresOn) })}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  )
}

function RefBox({
  icon: Icon,
  title,
  headingId,
  children,
}: {
  icon: typeof Layers
  title: string
  headingId?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border bg-background p-4">
      <h3 id={headingId} className="flex items-center gap-1.5 text-xs font-black text-muted">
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
      <span className="shrink-0 text-xs font-bold text-muted">{label}</span>
      <span className="min-w-0 truncate text-right font-bold">{children}</span>
    </p>
  )
}
