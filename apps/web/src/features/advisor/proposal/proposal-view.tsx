'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { AlertTriangle, BadgeCheck, Download, FileText, LoaderCircle, Target } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { QueryError } from '@/shared/ui/query-error'
import { FilterSelect } from '@/shared/ui/filter-select'
import { Segment } from '@/shared/ui/segment'
import { Skeleton } from '@/shared/ui/skeleton'
import { advisorQueries } from '../queries'
import { ApplyDialog } from './apply-dialog'
import { CompareDialog } from './compare-dialog'
import { ItemStatusChip } from './followup-dialog'
import { ItemDialog } from './item-dialog'
import { ProposalMarkdown } from './proposal-markdown'
import { ReleaseDialog } from './release-dialog'
import { RewriteDialog } from './rewrite-dialog'
import { SuggestDialog } from './suggest-dialog'
import Link from 'next/link'
import { routes } from '@/shared/lib/routes'
import { ProposalAdrDialog } from './adr-dialog'

type View = Schemas['ProposalViewDto']
type Section = Schemas['ProposalSectionDto']
type Finding = Schemas['ProposalFindingDto']
type Item = Schemas['ProposalItemDto']

const DRAFT = 'draft'

const TABS = ['body', 'matrix', 'decisions'] as const
const STATUSES = ['met', 'partial', 'unmet', 'out_of_scope'] as const
type Tab = (typeof TABS)[number]

const MATRIX_TONE: Record<string, string> = {
  met: 'bg-st-accepted/12 text-st-accepted',
  partial: 'bg-st-needs/12 text-st-needs',
  unmet: 'bg-danger/10 text-danger',
  out_of_scope: 'bg-surface-2 text-muted',
}

const exportHref = (id: string, format: 'md' | 'csv', section?: string, release?: number) =>
  `/api/v1/advisor/requests/${id}/proposal/export?format=${format}${section ? `&section=${encodeURIComponent(section)}` : ''}${release ? `&release=${release}` : ''}`

const statusMap = (items: Item[]) => new Map(items.map((i) => [i.key, i.status]))

/** 054 제안 초안 결과: 장 목록·본문·점검, 요구사항 추적표, 결정·가정·질문 */
export function ProposalView({ requestId }: { requestId: string }) {
  const t = useTranslations('advisor.proposal')
  const tf = useTranslations('advisor.proposal.followup')
  const [release, setRelease] = useState<number | undefined>(undefined)
  const query = useQuery(advisorQueries.proposal(requestId, release))
  const [tab, setTab] = useState<Tab>('body')
  if (query.isPending) return <Skeleton className="h-96 rounded-2xl" />
  if (!query.data) return <QueryError query={query} />
  const p = query.data
  const releaseOptions = [
    { value: DRAFT, label: tf('release.draft') },
    ...p.releases.map((r) => ({
      value: String(r.number),
      label: `v${r.number} · ${r.createdAt.slice(0, 10)}`,
    })),
  ]
  return (
    <div className="flex flex-col gap-6">
      <QueryError query={query} compact />
      <FollowupBar proposal={p} onReleased={setRelease} />
      {p.release ? <ReleaseBanner release={p.release} /> : null}
      <Summary proposal={p} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segment
          label={t('sections')}
          options={TABS}
          value={tab}
          onChange={setTab}
          text={(v) => t(`tabs.${v}`)}
        />
        <div className="flex flex-wrap items-center gap-2">
          {p.releases.length > 0 ? (
            <FilterSelect
              label={tf('release.pick')}
              value={release === undefined ? DRAFT : String(release)}
              options={releaseOptions}
              onChange={(v) => setRelease(v === DRAFT ? undefined : Number(v))}
            />
          ) : null}
          <ExportLinks requestId={requestId} release={p.release?.number} />
        </div>
      </div>
      {tab === 'body' ? <BodyTab proposal={p} /> : null}
      {tab === 'matrix' ? <MatrixTab proposal={p} /> : null}
      {tab === 'decisions' ? <DecisionsTab proposal={p} /> : null}
    </div>
  )
}

function Summary({ proposal: p }: { proposal: View }) {
  const t = useTranslations('advisor.proposal')
  const counts = p.matrixCounts
  return (
    <section className="grid gap-4 rounded-2xl border bg-surface p-5 shadow-card lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="text-sm font-black text-brand">{t('summary')}</h2>
        <p className="text-sm leading-7">{p.outline?.summary ?? '—'}</p>
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <FileText aria-hidden className="size-3.5" />
          {t('documents')}:{' '}
          {p.documents.map((d) => `${d.title} (${t('revision', { n: d.revision })})`).join(', ')}
        </p>
        {p.strategyNote ? (
          <p className="text-xs leading-relaxed text-muted">
            {t('strategy')}: {p.strategyNote}
          </p>
        ) : null}
      </div>
      <ul className="flex flex-wrap items-start gap-2 self-start" aria-label={t('tabs.matrix')}>
        {STATUSES.map((s) => (
          <li key={s} className={cn('rounded-xl px-3 py-2 text-center', MATRIX_TONE[s])}>
            <span className="block text-lg font-black tabular-nums">{counts[s]}</span>
            <span className="text-[11px] font-bold">{t(`matrix.status.${s}`)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** 056 팔로업 줄: 반영 대기·회의록에서 찾기·확정·비교. 확정판을 보고 있을 때는 숨긴다 */
function FollowupBar({ proposal: p, onReleased }: { proposal: View; onReleased: (n: number) => void }) {
  const t = useTranslations('advisor.proposal.followup')
  if (p.release) return null
  const writing = p.sections.some((s) => s.status === 'writing')
  const blocked = writing
    ? t('release.blockedWriting')
    : p.pendingCount > 0
      ? t('release.blockedPending')
      : null
  const open = p.items.filter((i) => i.status === 'open').length
  return (
    <section
      aria-label={t('label')}
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-2xl border px-5 py-3.5',
        p.pendingCount > 0 ? 'border-st-needs/40 bg-st-needs/8' : 'bg-surface',
      )}
    >
      <p className="min-w-0 flex-1 text-sm">
        {p.pendingCount > 0 ? (
          <span className="font-bold text-st-needs">{t('pending', { n: p.pendingCount })}</span>
        ) : (
          <span className="text-muted">{t('openCount', { n: open, total: p.items.length })}</span>
        )}
        {p.releases[0] ? (
          <span className="ml-2 text-xs text-muted">
            · {t('latestRelease', { n: p.releases[0].number, date: p.releases[0].createdAt.slice(0, 10) })}
          </span>
        ) : null}
      </p>
      {p.canRewrite ? (
        <>
          <SuggestDialog requestId={p.requestId} projectId={p.projectId} />
          {p.pendingCount > 0 ? <ApplyDialog requestId={p.requestId} pending={p.pendingCount} /> : null}
          <ReleaseDialog
            requestId={p.requestId}
            next={(p.releases[0]?.number ?? 0) + 1}
            blocked={blocked}
            onReleased={onReleased}
          />
        </>
      ) : null}
      {p.releases.length > 0 ? (
        <CompareDialog requestId={p.requestId} releases={p.releases.map((r) => r.number)} />
      ) : null}
      {p.canRewrite && blocked ? <p className="basis-full text-xs text-muted">{blocked}</p> : null}
    </section>
  )
}

function ReleaseBanner({ release: r }: { release: NonNullable<View['release']> }) {
  const t = useTranslations('advisor.proposal.followup.release')
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-st-accepted/40 bg-st-accepted/8 px-5 py-3.5 text-sm">
      <BadgeCheck aria-hidden className="size-4 text-st-accepted" />
      <span className="font-black text-st-accepted">{t('viewing', { n: r.number })}</span>
      <span className="text-xs text-muted">
        {t('meta', { date: r.createdAt.slice(0, 10), by: r.finalizedBy ?? '—' })}
        {r.warningTotal > 0 ? ` · ${t('warned', { n: r.warningTotal })}` : ''}
      </span>
      {r.note ? <p className="basis-full text-xs leading-relaxed">{r.note}</p> : null}
    </section>
  )
}

function ExportLinks({ requestId, release }: { requestId: string; release: number | undefined }) {
  const t = useTranslations('advisor.proposal.export')
  const link =
    'inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-3.5 text-[13px] font-bold transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('label')}>
      <a className={link} href={exportHref(requestId, 'md', undefined, release)} download>
        <Download aria-hidden className="size-3.5" />
        {release ? t('release', { n: release }) : t('all')}
      </a>
      <a className={link} href={exportHref(requestId, 'csv', undefined, release)} download>
        <Download aria-hidden className="size-3.5" />
        {t('csv')}
      </a>
    </div>
  )
}

function BodyTab({ proposal: p }: { proposal: View }) {
  const t = useTranslations('advisor.proposal')
  const findingsBy = (key: string) => p.findings.filter((f) => f.sectionKey === key)
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[13rem_minmax(0,1fr)_20rem]">
      <nav aria-label={t('sections')} className="xl:sticky xl:top-20">
        <ol className="flex flex-col gap-0.5 max-xl:flex-row max-xl:flex-wrap max-xl:gap-1.5">
          {p.sections.map((s) => (
            <li key={s.key}>
              <a
                href={`#section-${s.key}`}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors hover:bg-surface-2"
              >
                <StatusDot status={s.status} />
                <span className="min-w-0 truncate font-bold">{s.title}</span>
                {findingsBy(s.key).length > 0 ? (
                  <span className="ml-auto rounded-full bg-danger/10 px-1.5 text-[11px] font-black text-danger tabular-nums">
                    {findingsBy(s.key).length}
                  </span>
                ) : null}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="flex min-w-0 flex-col gap-6">
        {p.sections.map((s) => (
          <SectionArticle
            key={s.key}
            requestId={p.requestId}
            section={s}
            canRewrite={p.canRewrite}
            items={p.items}
            release={p.release?.number}
          />
        ))}
      </div>
      <FindingsPanel findings={p.findings} sections={p.sections} />
    </div>
  )
}

function StatusDot({ status }: { status: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'size-2 shrink-0 rounded-full',
        status === 'ready' && 'bg-st-accepted',
        status === 'writing' && 'animate-pulse bg-primary',
        status === 'failed' && 'bg-danger',
      )}
    />
  )
}

function SectionArticle({
  requestId,
  section: s,
  canRewrite,
  items,
  release,
}: {
  requestId: string
  section: Section
  canRewrite: boolean
  items: Item[]
  release: number | undefined
}) {
  const t = useTranslations('advisor.proposal')
  const te = useTranslations('advisor.proposal.export')
  return (
    <article
      id={`section-${s.key}`}
      className="scroll-mt-24 rounded-2xl border bg-surface p-6 shadow-card"
      aria-busy={s.status === 'writing'}
    >
      <header className="mb-4 flex flex-wrap items-center gap-3 border-b pb-3">
        <h3 className="text-lg font-black text-brand">{s.title}</h3>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
          {t('revision', { n: s.revision })}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          {s.status === 'ready' ? (
            <a
              href={exportHref(requestId, 'md', s.key, release)}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-muted hover:bg-surface-2"
            >
              <Download aria-hidden className="size-3.5" />
              {te('section')}
            </a>
          ) : null}
          {canRewrite ? (
            <RewriteDialog
              requestId={requestId}
              sectionKey={s.key}
              sectionTitle={s.title}
              disabled={s.status === 'writing'}
            />
          ) : null}
        </span>
      </header>
      {s.fallback || (s.status === 'failed' && s.failure) ? (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-danger/8 px-3 py-2 text-xs font-bold text-danger">
          <AlertTriangle aria-hidden className="size-3.5" />
          {s.fallback ? t('fallback') : `${t('failed')} — ${s.failure ?? ''}`}
        </p>
      ) : null}
      {s.status === 'writing' ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          {t('writing')}
        </p>
      ) : s.body ? (
        <ProposalMarkdown body={s.body} citations={s.citations} itemStatus={statusMap(items)} />
      ) : null}
      {s.instruction ? (
        <p className="mt-4 border-t border-dashed pt-3 text-xs text-muted">
          {t('instruction', { text: s.instruction })}
        </p>
      ) : null}
    </article>
  )
}

function FindingsPanel({ findings, sections }: { findings: Finding[]; sections: Section[] }) {
  const t = useTranslations('advisor.proposal.findings')
  const titles = new Map(sections.map((s) => [s.key, s.title]))
  return (
    <aside className="flex flex-col gap-3 rounded-2xl border bg-surface p-5 shadow-card xl:sticky xl:top-20">
      <h3 className="text-sm font-black text-brand">
        {t('title')} <span className="text-muted tabular-nums">{findings.length}</span>
      </h3>
      {findings.length === 0 ? <p className="text-sm text-muted">{t('empty')}</p> : null}
      <ol className="flex max-h-[70dvh] flex-col gap-2 overflow-y-auto">
        {findings.map((f) => (
          <li key={f.key} className="rounded-xl border bg-background px-3 py-2.5 text-xs leading-relaxed">
            <p className="mb-1 flex flex-wrap items-center gap-1.5">
              <span className="font-mono font-black text-muted">{f.key}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-px font-bold',
                  f.kind === 'uncovered' || f.kind === 'unsupported_fact'
                    ? 'bg-st-needs/12 text-st-needs'
                    : 'bg-danger/10 text-danger',
                )}
              >
                {t(`kind.${f.kind as 'uncovered'}`)}
              </span>
              {f.sectionKey ? (
                <a href={`#section-${f.sectionKey}`} className="font-bold text-link hover:underline">
                  {titles.get(f.sectionKey) ?? f.sectionKey}
                </a>
              ) : null}
            </p>
            {f.quote ? <p className="mb-1 border-l-2 pl-2 text-muted">“{f.quote}”</p> : null}
            <p>{f.message}</p>
            {f.citation || f.exceptionAdr ? (
              <p className="mt-1 font-mono text-[11px] text-muted">
                {f.citation}
                {f.exceptionAdr ? ` · ${t('exception', { adr: f.exceptionAdr })}` : ''}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </aside>
  )
}

function MatrixTab({ proposal: p }: { proposal: View }) {
  const t = useTranslations('advisor.proposal.matrix')
  const titles = new Map(p.sections.map((s) => [s.key, s.title]))
  const sources = new Map((p.outline?.requirements ?? []).map((r) => [r.id, r.source]))
  const responses = new Map((p.outline?.requirements ?? []).map((r) => [r.id, r.response]))
  return (
    <div className="overflow-x-auto rounded-2xl border bg-surface shadow-card">
      <table className="w-full text-sm">
        <thead className="bg-surface-2 text-left text-xs text-muted">
          <tr>
            <th className="px-4 py-2.5 font-bold">{t('requirement')}</th>
            <th className="px-4 py-2.5 font-bold">{t('name')}</th>
            <th className="px-4 py-2.5 font-bold">{t('state')}</th>
            <th className="px-4 py-2.5 font-bold">{t('section')}</th>
            <th className="px-4 py-2.5 font-bold">{t('note')}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {p.matrix.map((r) => (
            <tr key={r.requirementId} className="align-top">
              <td className="px-4 py-2.5 font-mono text-xs font-bold whitespace-nowrap">
                {r.requirementId}
                {sources.get(r.requirementId) === 'principle' ? (
                  <span className="ml-1 font-sans text-[10px] text-muted">{t('fromPrinciple')}</span>
                ) : null}
                <ResponseLink citation={responses.get(r.requirementId) ?? null} />
              </td>
              <td className="px-4 py-2.5">{r.title}</td>
              <td className="px-4 py-2.5">
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap',
                    MATRIX_TONE[r.status],
                  )}
                >
                  {t(`status.${r.status as 'met'}`)}
                </span>
              </td>
              <td className="px-4 py-2.5 text-xs whitespace-nowrap">
                {r.sectionKey ? (
                  <a href={`#section-${r.sectionKey}`} className="text-link hover:underline">
                    {titles.get(r.sectionKey) ?? r.sectionKey}
                  </a>
                ) : (
                  '—'
                )}
              </td>
              <td className="px-4 py-2.5 text-xs leading-relaxed text-muted">{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** 승인된 대응 전략(061)이 있는 요구사항: 그 원칙으로 간다 */
function ResponseLink({ citation }: { citation: string | null }) {
  const t = useTranslations('advisor.proposal.matrix')
  const m = citation ? /^(PRN-[A-Z]{2}-\d+)@v(\d+)$/.exec(citation) : null
  if (!m?.[1]) return null
  return (
    <Link
      href={routes.principles.detail(m[1], Number(m[2]))}
      title={t('responseHint', { citation: m[1] })}
      className="mt-1 flex w-fit items-center gap-1 rounded-full bg-link/10 px-2 py-0.5 font-sans text-[10px] font-bold text-link hover:bg-link/15"
    >
      <Target aria-hidden className="size-3" />
      {t('response')}
    </Link>
  )
}

function DecisionsTab({ proposal: p }: { proposal: View }) {
  const t = useTranslations('advisor.proposal.decisions')
  const o = p.outline
  if (!o) return null
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="flex flex-col gap-3 rounded-2xl border bg-surface p-5 shadow-card lg:col-span-2">
        <h3 className="text-sm font-black text-brand">{t('title')}</h3>
        <ol className="flex flex-col gap-3">
          {o.decisions.map((d) => (
            <li key={d.key} className="rounded-xl border bg-background p-4 text-sm leading-relaxed">
              <p className="font-bold">
                <span className="mr-2 font-mono text-xs text-muted">{d.key}</span>
                {d.title}: {d.decision}
              </p>
              <p className="mt-1 text-muted">{d.rationale}</p>
              {d.alternatives.length > 0 ? (
                <p className="mt-1 text-xs text-muted">
                  {t('alternatives')}: {d.alternatives.join(' · ')}
                </p>
              ) : null}
              {d.citations.length > 0 ? (
                <p className="mt-1 font-mono text-[11px] text-brand">
                  {d.citations.map((c) => c.ref).join(' ')}
                </p>
              ) : null}
              {d.adrs.length > 0 || p.canDraftAdr ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {d.adrs.map((a) => (
                    <Link
                      key={a.code}
                      href={routes.adrs.edit(a.code)}
                      className="rounded-full bg-surface-2 px-2.5 py-1 font-mono text-[11px] font-bold text-brand hover:underline"
                    >
                      {t('adr', { code: a.code })}
                    </Link>
                  ))}
                  {p.canDraftAdr ? (
                    <ProposalAdrDialog
                      requestId={p.requestId}
                      decisionKey={d.key}
                      release={p.release?.number}
                    />
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
      <ItemList proposal={p} kind="assumption" title={t('assumptions')} />
      <ItemList proposal={p} kind="question" title={t('questions')} />
    </div>
  )
}

/** 056 가정·질문: 상태·근거·기댄 장·반영 대기 표시, 고치기 */
function ItemList({
  proposal: p,
  kind,
  title,
}: {
  proposal: View
  kind: 'assumption' | 'question'
  title: string
}) {
  const t = useTranslations('advisor.proposal.followup')
  const titles = new Map(p.sections.map((s) => [s.key, s.title]))
  const items = p.items.filter((i) => i.kind === kind)
  return (
    <section className="flex flex-col gap-3 rounded-2xl border bg-surface p-5 shadow-card">
      <h3 className="text-sm font-black text-brand">
        {title} <span className="text-muted tabular-nums">{items.length}</span>
      </h3>
      <ul className="flex flex-col gap-2.5 text-sm leading-relaxed">
        {items.map((i) => (
          <li
            key={i.key}
            className={cn('rounded-xl border bg-background px-3.5 py-3', i.pending && 'border-st-needs/50')}
          >
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-black text-muted">{i.key}</span>
              <ItemStatusChip status={i.status} label={t(`status.${i.status}`)} />
              {i.pending ? (
                <span className="text-[11px] font-bold text-st-needs">{t('pendingMark')}</span>
              ) : null}
              {p.canRewrite ? (
                <span className="ml-auto">
                  <ItemDialog requestId={p.requestId} projectId={p.projectId} item={i} />
                </span>
              ) : null}
            </p>
            <p
              className={cn(
                'mt-1',
                (i.status === 'rejected' || i.status === 'dropped') && 'text-muted line-through',
              )}
            >
              {i.text}
            </p>
            {i.content ? <p className="mt-1 font-bold">→ {i.content}</p> : null}
            {i.note ? <p className="mt-1 text-xs text-muted">{i.note}</p> : null}
            <p className="mt-1.5 text-xs text-muted">
              {kind === 'assumption' ? t('dependsOn') : t('affects')}:{' '}
              {i.sections.length > 0 ? i.sections.map((k) => titles.get(k) ?? k).join(' · ') : '—'}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
