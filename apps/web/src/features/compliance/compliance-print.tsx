'use client'

import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { formatKstDate, formatKstDateTime } from '@/shared/lib/datetime'
import { formatRate } from '@/shared/lib/format-rate'
import { PRINT_MUTED, PrintSection, PrintSheet, PrintStatus, usePrintLoad } from '@/shared/ui/print-sheet'
import { GRADES } from './dashboard/grade-marks'
import { ASSESSMENT_STAGES } from './stages'

type Detail = Schemas['AssessmentDetailDto']
type Version = Schemas['AssessmentVersionDto']
type Action = Schemas['ActionDto']

interface AssessmentLoaded {
  stamp: Schemas['ExportStampDto']
  detail: Detail
  version: Version
  actions: Action[]
}

/** 서버에 반출 기록(감사)을 남긴 뒤에만 내용을 그리고 워터마크를 찍는다 */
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
  const { result, error } = usePrintLoad(load, `${code}@${versionNo ?? ''}`)
  if (!result) return <PrintStatus error={error} preparing={t('print.preparing')} />

  const { stamp, detail, version, actions } = result
  const isLatest = detail.versions?.at(-1)?.versionNo === version.versionNo
  const none = <p className={PRINT_MUTED}>{t('print.none')}</p>
  const self = (answer: string | null) => (answer ? t(`print.self.${answer}`) : t('print.self.none'))
  const judgment = (value: string | null) =>
    value ? t(`compare.judgment.${value}`) : t('compare.judgment.none')
  const { counts } = version.score

  return (
    <PrintSheet
      mark={stamp.watermark}
      printLabel={t('print.print')}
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
      <PrintSection title={t('print.score')}>
        <p>
          {t('compare.counts', {
            compliant: counts.compliant,
            noncompliant: counts.noncompliant,
            exception: counts.exception,
            na: counts.na,
          })}
          {` · ${t('print.threshold', { rate: formatRate(version.score.passThreshold) })}`}
        </p>
      </PrintSection>

      <PrintSection title={`${t('print.items')} (${version.items.length})`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={`border-b text-xs ${PRINT_MUTED}`}>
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
                    <p className={`mt-0.5 text-xs ${PRINT_MUTED}`}>
                      {item.grounds.map((g) => `${g.label}${g.title ? ` ${g.title}` : ''}`).join(' · ')}
                    </p>
                  ) : null}
                  {item.self.note ? (
                    <p className="mt-1 whitespace-pre-wrap">
                      <span className={PRINT_MUTED}>{t('print.selfNote')} </span>
                      {item.self.note}
                    </p>
                  ) : null}
                  {item.judgment.note ? (
                    <p className="mt-1 whitespace-pre-wrap">
                      <span className={PRINT_MUTED}>{t('print.judgmentNote')} </span>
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
      </PrintSection>

      <PrintSection title={t('print.technologies')}>
        <p>{version.technologies.map((x) => x.name).join(' · ') || t('print.none')}</p>
      </PrintSection>

      <PrintSection title={t('print.approval')}>
        {isLatest && detail.stages.length > 0 ? (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={`border-b text-xs ${PRINT_MUTED}`}>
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
          <p className={PRINT_MUTED}>{isLatest ? t('print.noApproval') : t('print.olderVersion')}</p>
        )}
      </PrintSection>

      <PrintSection title={`${t('print.actions')} (${actions.length})`}>
        {actions.length === 0 ? (
          none
        ) : (
          <ol className="flex flex-col gap-3">
            {actions.map((a) => (
              <li key={a.no} className="break-inside-avoid">
                <p className="font-bold">
                  {`A-${a.no} · ${a.title}`}
                  <span className={`ml-2 text-xs font-bold ${PRINT_MUTED}`}>
                    {t(`system.actionStatus.${a.status}`)}
                  </span>
                </p>
                <p className={`mt-0.5 text-xs ${PRINT_MUTED}`}>
                  {t('print.assignee')} {a.assignee.name} · {t('print.dueOn')} {a.dueOn}
                  {a.itemKeys.length > 0 ? ` · ${a.itemKeys.join(' ')}` : ''}
                </p>
                {a.body ? <p className="mt-1 whitespace-pre-wrap">{a.body}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </PrintSection>
    </PrintSheet>
  )
}

/** 요약 조회가 곧 반출 기록이다 */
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
  const { result, error } = usePrintLoad(load, id)
  if (!result) return <PrintStatus error={error} preparing={t('print.preparing')} />

  const { campaign, divisions, rows, stamp } = result.summary
  const divisionName = (code: string) => result.names[code] ?? code
  const total = (p: Record<string, number>) => Object.values(p).reduce((n, v) => n + v, 0)
  const done = (p: Record<string, number>) =>
    (p['approved'] ?? 0) + (p['waived'] ?? 0) + (p['superseded'] ?? 0)

  return (
    <PrintSheet
      mark={stamp.watermark}
      printLabel={t('print.print')}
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
      <PrintSection title={t('print.byDivision')}>
        {divisions.length === 0 ? (
          <p className={PRINT_MUTED}>{t('print.none')}</p>
        ) : (
          <table className="w-full border-collapse text-left tabular-nums">
            <thead>
              <tr className={`border-b text-xs ${PRINT_MUTED}`}>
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
      </PrintSection>

      <PrintSection title={t('print.byStage')}>
        <p>
          {ASSESSMENT_STAGES.filter((s) => (campaign.progress[s] ?? 0) > 0)
            .map((s) => `${t(`stage.${s}`)} ${campaign.progress[s]}`)
            .join(' · ') || t('print.none')}
        </p>
      </PrintSection>

      <PrintSection title={`${t('print.assessments')} (${rows.length})`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={`border-b text-xs ${PRINT_MUTED}`}>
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
      </PrintSection>
    </PrintSheet>
  )
}
