'use client'

import type { Schemas } from '@tig/api-client'
import { Printer } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { Markdown } from '@/shared/ui/markdown/markdown'

type Exported = Schemas['ReviewExportResultDto']
type Detail = Schemas['ReviewDetailDto']
type Version = Schemas['ReviewVersionDto']
type Finding = Schemas['FindingDto']

interface Loaded {
  exported: Exported
  detail: Detail
  version: Version
  findings: Finding[]
}

const MUTED = 'text-[#476996]'

/**
 * 리뷰 반출(005 FR-038): 서버에 반출 기록(감사)을 남긴 뒤에만 내용을 그리고 워터마크를 찍는다.
 * 요청 내용·체크리스트 응답·결재 기록·지적사항을 담는다. 결재 기록은 최신 버전에서만 의미가 있다.
 */
export function ReviewPrint({ code, versionNo }: { code: string; versionNo: number | null }) {
  const t = useTranslations('reviews')
  const problem = useProblemMessage()
  const [result, setResult] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const run = async (): Promise<Loaded> => {
      const detail = await unwrap(api.GET('/api/v1/reviews/{code}', { params: { path: { code } } }))
      const target = versionNo ?? detail.version?.versionNo ?? detail.versionNo
      const exported = await unwrap(
        api.POST('/api/v1/reviews/{code}/export', {
          params: { path: { code } },
          body: { versionNo: target },
        }),
      )
      const [version, findings] = await Promise.all([
        unwrap(
          api.GET('/api/v1/reviews/{code}/versions/{versionNo}', {
            params: { path: { code, versionNo: target } },
          }),
        ),
        unwrap(api.GET('/api/v1/reviews/{code}/findings', { params: { path: { code } } })),
      ])
      return { exported, detail, version, findings }
    }
    run().then(setResult, (cause: unknown) => setError(problem(cause)))
  }, [code, versionNo, problem])

  useEffect(() => {
    if (!result) return
    const id = window.setTimeout(() => window.print(), 300)
    return () => window.clearTimeout(id)
  }, [result])

  if (error)
    return (
      <main className="mx-auto max-w-xl p-10">
        <Alert tone="error">{error}</Alert>
      </main>
    )
  if (!result)
    return (
      <main className="p-10 text-center text-sm text-muted" role="status">
        {t('print.preparing')}
      </main>
    )

  const { exported, detail, version, findings } = result
  const isLatest = detail.versions?.at(-1)?.versionNo === version.versionNo
  const mark = t('print.watermark', {
    name: exported.exporter.name,
    at: formatKstDateTime(exported.exportedAt),
    id: exported.exportId.slice(0, 8),
  })
  const answers = new Map(version.body.answers.map((a) => [a.itemNo, a]))
  const none = <p className={MUTED}>{t('detail.none')}</p>
  const section = (title: string, body: ReactNode) => (
    <section className="break-inside-avoid-page">
      <h2 className="border-b pb-1 text-base font-black">{title}</h2>
      <div className="mt-2 text-sm">{body}</div>
    </section>
  )

  return (
    <div className="print-sheet bg-white text-[#0b1437]">
      <div className="print-mark print-mark-top">{mark}</div>
      <div className="print-mark print-mark-bottom">{mark}</div>
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-8 py-12">
        <header className="flex items-start justify-between gap-6 border-b pb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-[#1e64dc]">{t('print.eyebrow')}</p>
            <h1 className="mt-2 text-3xl font-black">{version.title}</h1>
            <p className={`mt-1 text-sm ${MUTED}`}>
              {`${code}@v${version.versionNo}`} · {t(`status.${version.status}`)}
              {isLatest && detail.result ? ` · ${t(`result.${detail.result}`)}` : ''}
            </p>
            <p className={`mt-1 text-sm ${MUTED}`}>
              {detail.system.name} · {detail.cycle.label ?? detail.cycle.name} · {detail.gate.name}
              {detail.owner ? ` · ${t('detail.owner')} ${detail.owner.name}` : ''}
            </p>
            <p className={`mt-2 text-xs ${MUTED}`}>{mark}</p>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 whitespace-nowrap print:hidden"
            onClick={() => window.print()}
          >
            <Printer aria-hidden className="size-4" />
            {t('detail.print')}
          </Button>
        </header>

        {section(
          t('detail.summary'),
          version.body.summary ? <Markdown source={version.body.summary} /> : none,
        )}
        {section(
          t('detail.technologies'),
          <p>{version.technologies.map((x) => x.name).join(' · ') || t('detail.none')}</p>,
        )}
        {section(
          t('detail.grounds'),
          version.grounds.length === 0 ? (
            none
          ) : (
            <ul className="list-disc pl-5">
              {version.grounds.map((g) => (
                <li key={g.label}>
                  {g.label}
                  {g.title ? ` ${g.title}` : ''}
                  {g.retired ? ` (${t('detail.retired')})` : ''}
                </li>
              ))}
            </ul>
          ),
        )}
        {section(
          t('detail.links'),
          version.body.links.length === 0 ? (
            none
          ) : (
            <ul className="list-disc pl-5">
              {version.body.links.map((l) => (
                <li key={l.url}>
                  {l.name} — <span className="break-all">{l.url}</span>
                </li>
              ))}
            </ul>
          ),
        )}

        {section(
          `${t('detail.checklist')} (${t('print.answerSummary', version.answerSummary)})`,
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={`border-b text-xs ${MUTED}`}>
                <th className="w-10 py-1.5 pr-2">#</th>
                <th className="py-1.5 pr-2">{t('print.question')}</th>
                <th className="w-20 py-1.5">{t('print.answer')}</th>
              </tr>
            </thead>
            <tbody>
              {version.checklist.items.map((item) => {
                const a = answers.get(item.no)
                return (
                  <tr key={item.no} className="break-inside-avoid border-b align-top">
                    <td className="py-2 pr-2 tabular-nums">{item.no}</td>
                    <td className="py-2 pr-2">
                      <p className="font-bold">{item.question}</p>
                      {a?.note ? <p className="mt-1 whitespace-pre-wrap">{a.note}</p> : null}
                      {a && a.evidence.length > 0 ? (
                        <p className={`mt-1 text-xs break-all ${MUTED}`}>
                          {a.evidence.map((e) => `${e.name} ${e.url}`).join(' · ')}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-2 font-bold">
                      {a?.answer ? t(`answer.${a.answer}`) : t('answer.none')}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>,
        )}

        {section(
          t('print.approval'),
          isLatest && detail.stages.length > 0 ? (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className={`border-b text-xs ${MUTED}`}>
                  <th className="w-10 py-1.5 pr-2">#</th>
                  <th className="py-1.5 pr-2">{t('print.stage')}</th>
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
                    <td className="py-2 pr-2">{t(`stage.${s.decision}`)}</td>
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
          ),
        )}

        {section(
          `${t('findings.title')} (${findings.length})`,
          findings.length === 0 ? (
            none
          ) : (
            <ol className="flex flex-col gap-4">
              {findings.map((f) => (
                <li key={f.no} className="break-inside-avoid">
                  <p className="font-bold">
                    {`F-${f.no} · [${t(`severity.${f.severity}`)}] ${f.title}`}
                    <span className={`ml-2 text-xs font-bold ${MUTED}`}>
                      {t(`findingStatus.${f.status}`)}
                    </span>
                  </p>
                  <p className={`mt-0.5 text-xs ${MUTED}`}>
                    {t('print.assignee')} {f.assignee.name}
                    {f.dueOn ? ` · ${t('print.dueOn')} ${f.dueOn}` : ''}
                    {f.checklistItemNos.length > 0
                      ? ` · ${t('print.items')} ${f.checklistItemNos.map((n) => `#${n}`).join(' ')}`
                      : ''}
                    {f.grounds.length > 0 ? ` · ${f.grounds.map((g) => g.label).join(', ')}` : ''}
                  </p>
                  {f.body ? <Markdown source={f.body} className="mt-1" /> : null}
                </li>
              ))}
            </ol>
          ),
        )}
      </div>
    </div>
  )
}
