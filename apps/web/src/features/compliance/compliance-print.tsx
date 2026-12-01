'use client'

import type { Schemas } from '@tig/api-client'
import { Printer } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { formatKstDate, formatKstDateTime } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { formatRate, GRADES, STAGES } from './dashboard/grade-marks'

type Stamp = Schemas['ExportStampDto']
type Detail = Schemas['AssessmentDetailDto']
type Version = Schemas['AssessmentVersionDto']
type Action = Schemas['ActionDto']

const MUTED = 'text-[#476996]'

/** 반출이 끝나면 한 번만 인쇄 창을 연다 */
function useLoad<T>(load: () => Promise<T>, key: string) {
  const problem = useProblemMessage()
  const [result, setResult] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const started = useRef<string | null>(null)
  useEffect(() => {
    if (started.current === key) return
    started.current = key
    load().then(setResult, (cause: unknown) => setError(problem(cause)))
  }, [key, load, problem])
  useEffect(() => {
    if (!result) return
    const id = window.setTimeout(() => window.print(), 300)
    return () => window.clearTimeout(id)
  }, [result])
  return { result, error }
}

function Sheet({
  stamp,
  eyebrow,
  title,
  meta,
  children,
}: {
  stamp: Stamp
  eyebrow: string
  title: string
  meta: ReactNode
  children: ReactNode
}) {
  const t = useTranslations('compliance.views.print')
  // 서버가 반출자·반출 시각(KST)·대외비를 한 줄로 만들어 준다
  const mark = stamp.watermark
  return (
    <div className="print-sheet bg-white text-[#0b1437]">
      <div className="print-mark print-mark-top">{mark}</div>
      <div className="print-mark print-mark-bottom">{mark}</div>
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-8 py-12">
        <header className="flex items-start justify-between gap-6 border-b pb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-[#1e64dc]">{eyebrow}</p>
            <h1 className="mt-2 text-3xl font-black">{title}</h1>
            <div className={`mt-1 text-sm ${MUTED}`}>{meta}</div>
            <p className={`mt-2 text-xs ${MUTED}`}>{mark}</p>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 whitespace-nowrap print:hidden"
            onClick={() => window.print()}
          >
            <Printer aria-hidden className="size-4" />
            {t('print')}
          </Button>
        </header>
        {children}
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid-page">
      <h2 className="border-b pb-1 text-base font-black">{title}</h2>
      <div className="mt-2 text-sm">{children}</div>
    </section>
  )
}

function Status({ error, preparing }: { error: string | null; preparing: string }) {
  if (error)
    return (
      <main className="mx-auto max-w-xl p-10">
        <Alert tone="error">{error}</Alert>
      </main>
    )
  return (
    <main className="p-10 text-center text-sm text-muted" role="status">
      {preparing}
    </main>
  )
}

interface AssessmentLoaded {
  stamp: Stamp
  detail: Detail
  version: Version
  actions: Action[]
}

/**
 * 평가 반출(006 FR-050): 서버에 반출 기록(감사)을 남긴 뒤에만 내용을 그리고 워터마크를 찍는다.
 * 점수·항목별 자가 점검과 판정·근거·예외·사용 기술·결재 기록·시정 조치를 담는다.
 */
export function AssessmentPrint({ code, versionNo }: { code: string; versionNo: number | null }) {
  const t = useTranslations('compliance.views')
  const [load] = useState(() => async (): Promise<AssessmentLoaded> => {
    const detail = await unwrap(
      api.GET('/api/v1/compliance/assessments/{code}', { params: { path: { code } } }),
    )
    const target = versionNo ?? detail.version?.versionNo ?? detail.versionNo
    const stamp = await unwrap(
      api.POST('/api/v1/compliance/assessments/{code}/export', {
        params: { path: { code }, query: { versionNo: target } },
      }),
    )
    const [version, actions] = await Promise.all([
      detail.version && detail.version.versionNo === target
        ? Promise.resolve(detail.version)
        : unwrap(
            api.GET('/api/v1/compliance/assessments/{code}/versions/{versionNo}', {
              params: { path: { code, versionNo: target } },
            }),
          ),
      unwrap(api.GET('/api/v1/compliance/assessments/{code}/actions', { params: { path: { code } } })),
    ])
    return { stamp, detail, version, actions }
  })
  const { result, error } = useLoad(load, `${code}@${versionNo ?? ''}`)
  if (!result) return <Status error={error} preparing={t('print.preparing')} />

  const { stamp, detail, version, actions } = result
  const isLatest = detail.versions?.at(-1)?.versionNo === version.versionNo
  const none = <p className={MUTED}>{t('print.none')}</p>
  const self = (answer: string | null) => (answer ? t(`print.self.${answer}`) : t('print.self.none'))
  const judgment = (value: string | null) =>
    value ? t(`compare.judgment.${value}`) : t('compare.judgment.none')
  const { counts } = version.score

  return (
    <Sheet
      stamp={stamp}
      eyebrow={t('print.eyebrow')}
      title={version.title}
      meta={
        <>
          <p>
            {version.citation} · {t(`stage.${detail.stage}`)}
            {version.score.grade || version.score.rate !== null
              ? ` · ${t(`grade.${version.score.grade ?? 'none'}`)} ${formatRate(version.score.rate)}`
              : ''}
          </p>
          <p>
            {detail.system.name} · {detail.campaign?.name ?? t('print.adhoc')} · {version.template.name} v
            {version.template.versionNo}
            {detail.assessor ? ` · ${t('print.assessor')} ${detail.assessor.name}` : ''}
            {detail.selfChecker ? ` · ${t('print.selfChecker')} ${detail.selfChecker.name}` : ''}
          </p>
        </>
      }
    >
      <Section title={t('print.score')}>
        <p>
          {t('compare.counts', {
            compliant: counts.compliant,
            noncompliant: counts.noncompliant,
            exception: counts.exception,
            na: counts.na,
          })}
          {` · ${t('print.threshold', { rate: formatRate(version.score.passThreshold) })}`}
        </p>
      </Section>

      <Section title={`${t('print.items')} (${version.items.length})`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={`border-b text-xs ${MUTED}`}>
              <th className="w-12 py-1.5 pr-2">{t('print.key')}</th>
              <th className="py-1.5 pr-2">{t('print.question')}</th>
              <th className="w-20 py-1.5 pr-2">{t('print.selfCheck')}</th>
              <th className="w-24 py-1.5">{t('print.judgment')}</th>
            </tr>
          </thead>
          <tbody>
            {version.items.map((item) => (
              <tr key={item.key} className="break-inside-avoid border-b align-top">
                <td className="py-2 pr-2 font-mono text-xs">{item.key}</td>
                <td className="py-2 pr-2">
                  <p className="font-bold">
                    {item.question}
                    {item.technology ? ` · ${item.technology.name}` : ''}
                  </p>
                  {item.grounds.length > 0 ? (
                    <p className={`mt-0.5 text-xs ${MUTED}`}>
                      {item.grounds.map((g) => `${g.label}${g.title ? ` ${g.title}` : ''}`).join(' · ')}
                    </p>
                  ) : null}
                  {item.self.note ? (
                    <p className="mt-1 whitespace-pre-wrap">
                      <span className={MUTED}>{t('print.selfNote')} </span>
                      {item.self.note}
                    </p>
                  ) : null}
                  {item.judgment.note ? (
                    <p className="mt-1 whitespace-pre-wrap">
                      <span className={MUTED}>{t('print.judgmentNote')} </span>
                      {item.judgment.note}
                    </p>
                  ) : null}
                  {item.exception ? (
                    <p className="mt-1 text-xs">
                      {t('print.exception')}{' '}
                      {item.exception.kind === 'adr' ? item.exception.adr : item.exception.reason}
                      {item.exception.expiresOn
                        ? ` · ${t('print.expiresOn', { date: item.exception.expiresOn })}`
                        : ''}
                    </p>
                  ) : null}
                </td>
                <td className="py-2 pr-2">{self(item.self.answer)}</td>
                <td className="py-2 font-bold">{judgment(item.judgment.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title={t('print.technologies')}>
        <p>{version.technologies.map((x) => x.name).join(' · ') || t('print.none')}</p>
      </Section>

      <Section title={t('print.approval')}>
        {isLatest && detail.stages.length > 0 ? (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={`border-b text-xs ${MUTED}`}>
                <th className="w-10 py-1.5 pr-2">#</th>
                <th className="py-1.5 pr-2">{t('print.stageName')}</th>
                <th className="py-1.5 pr-2">{t('print.reviewer')}</th>
                <th className="w-20 py-1.5 pr-2">{t('print.decision')}</th>
                <th className="w-40 py-1.5 pr-2">{t('print.decidedAt')}</th>
                <th className="py-1.5">{t('print.comment')}</th>
              </tr>
            </thead>
            <tbody>
              {detail.stages.map((s) => (
                <tr key={s.order} className="break-inside-avoid border-b">
                  <td className="py-2 pr-2 tabular-nums">{s.order}</td>
                  <td className="py-2 pr-2 font-bold">{s.name}</td>
                  <td className="py-2 pr-2">{s.reviewer?.name ?? '—'}</td>
                  <td className="py-2 pr-2">{t(`print.decisions.${s.decision}`)}</td>
                  <td className="py-2 pr-2 tabular-nums">
                    {s.decidedAt ? `${formatKstDateTime(s.decidedAt)} KST` : '—'}
                  </td>
                  <td className="py-2 whitespace-pre-wrap">{s.comment ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={MUTED}>{isLatest ? t('print.noApproval') : t('print.olderVersion')}</p>
        )}
      </Section>

      <Section title={`${t('print.actions')} (${actions.length})`}>
        {actions.length === 0 ? (
          none
        ) : (
          <ol className="flex flex-col gap-3">
            {actions.map((a) => (
              <li key={a.no} className="break-inside-avoid">
                <p className="font-bold">
                  {`A-${a.no} · ${a.title}`}
                  <span className={`ml-2 text-xs font-bold ${MUTED}`}>
                    {t(`system.actionStatus.${a.status}`)}
                  </span>
                </p>
                <p className={`mt-0.5 text-xs ${MUTED}`}>
                  {t('print.assignee')} {a.assignee.name} · {t('print.dueOn')} {a.dueOn}
                  {a.itemKeys.length > 0 ? ` · ${a.itemKeys.join(' ')}` : ''}
                </p>
                {a.body ? <p className="mt-1 whitespace-pre-wrap">{a.body}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </Section>
    </Sheet>
  )
}

/** 회차 요약 반출(006 FR-050): 부문별 등급·준수율 표와 평가별 한 줄. 요약 조회가 곧 반출 기록이다 */
export function CampaignSummaryPrint({ id }: { id: string }) {
  const t = useTranslations('compliance.views')
  const [load] = useState(() => async () => {
    const [summary, names] = await Promise.all([
      unwrap(api.GET('/api/v1/compliance/campaigns/{id}/summary', { params: { path: { id } } })),
      api.GET('/api/v1/divisions').then((r) => r.data ?? []),
    ])
    return {
      summary,
      names: Object.fromEntries(names.map((d) => [d.code, d.name])),
    }
  })
  const { result, error } = useLoad(load, id)
  if (!result) return <Status error={error} preparing={t('print.preparing')} />

  const { campaign, divisions, rows, stamp } = result.summary
  const divisionName = (code: string) => result.names[code] ?? code
  const total = (p: Record<string, number>) => Object.values(p).reduce((n, v) => n + v, 0)
  const done = (p: Record<string, number>) =>
    (p['approved'] ?? 0) + (p['waived'] ?? 0) + (p['superseded'] ?? 0)

  return (
    <Sheet
      stamp={stamp}
      eyebrow={t('print.campaignEyebrow')}
      title={campaign.name}
      meta={
        <p>
          {campaign.template.name}
          {campaign.template.versionNo ? ` v${campaign.template.versionNo}` : ''} · {t('print.dueOn')}{' '}
          {formatKstDate(campaign.dueOn)} · {t(`print.campaignStatus.${campaign.status}`)}
        </p>
      }
    >
      <Section title={t('print.byDivision')}>
        {divisions.length === 0 ? (
          <p className={MUTED}>{t('print.none')}</p>
        ) : (
          <table className="w-full border-collapse text-left tabular-nums">
            <thead>
              <tr className={`border-b text-xs ${MUTED}`}>
                <th className="py-1.5 pr-2">{t('print.division')}</th>
                <th className="py-1.5 pr-2 text-right">{t('print.progress')}</th>
                {GRADES.map((g) => (
                  <th key={g} className="py-1.5 pr-2 text-right">
                    {t(`grade.${g}`)}
                  </th>
                ))}
                <th className="py-1.5 text-right">{t('print.averageRate')}</th>
              </tr>
            </thead>
            <tbody>
              {divisions.map((d) => (
                <tr key={d.division} className="break-inside-avoid border-b">
                  <td className="py-2 pr-2 font-bold">{divisionName(d.division)}</td>
                  <td className="py-2 pr-2 text-right">
                    {done(d.progress)}/{total(d.progress)}
                  </td>
                  {GRADES.map((g) => (
                    <td key={g} className="py-2 pr-2 text-right">
                      {d.grades[g]}
                    </td>
                  ))}
                  <td className="py-2 text-right font-bold">{formatRate(d.averageRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title={t('print.byStage')}>
        <p>
          {STAGES.filter((s) => (campaign.progress[s] ?? 0) > 0)
            .map((s) => `${t(`stage.${s}`)} ${campaign.progress[s]}`)
            .join(' · ') || t('print.none')}
        </p>
      </Section>

      <Section title={`${t('print.assessments')} (${rows.length})`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={`border-b text-xs ${MUTED}`}>
              <th className="w-24 py-1.5 pr-2">{t('print.code')}</th>
              <th className="py-1.5 pr-2">{t('print.system')}</th>
              <th className="w-16 py-1.5 pr-2">{t('print.division')}</th>
              <th className="w-20 py-1.5 pr-2">{t('print.stageCol')}</th>
              <th className="w-24 py-1.5 pr-2">{t('print.gradeCol')}</th>
              <th className="w-16 py-1.5 pr-2 text-right">{t('print.rate')}</th>
              <th className="w-20 py-1.5 text-right">{t('print.openActions')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code} className="break-inside-avoid border-b">
                <td className="py-2 pr-2 font-mono text-xs">{r.code}</td>
                <td className="py-2 pr-2 font-bold">{r.system.name}</td>
                <td className="py-2 pr-2">{divisionName(r.system.division)}</td>
                <td className="py-2 pr-2">{t(`stage.${r.stage}`)}</td>
                <td className="py-2 pr-2">
                  {r.stage === 'approved' || r.grade ? t(r.grade ? `grade.${r.grade}` : 'grade.none') : '—'}
                </td>
                <td className="py-2 pr-2 text-right tabular-nums">{formatRate(r.rate)}</td>
                <td className="py-2 text-right tabular-nums">{r.actionCounts.open}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </Sheet>
  )
}
