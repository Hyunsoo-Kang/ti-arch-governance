'use client'

import type { Schemas } from '@tig/api-client'
import { Printer } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { useProblemMessage } from '@/shared/lib/api/use-problem-message'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { Markdown } from '@/shared/ui/markdown/markdown'

type Exported = Schemas['AdrExportResultDto']
type Version = Schemas['AdrVersionDto']
const CONSEQUENCE_KEYS = ['positive', 'negative', 'risks'] as const

/** ADR 반출(004 FR-031): 서버에 반출 기록을 남긴 뒤에만 내용을 그리고 워터마크를 찍는다(기준선과 같은 방식) */
export function AdrPrint({
  code,
  versionNo,
  divisionNames,
}: {
  code: string
  versionNo: number
  divisionNames: Record<string, string>
}) {
  const t = useTranslations('adrs')
  const problem = useProblemMessage()
  const [result, setResult] = useState<{ exported: Exported; version: Version } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const run = async () => {
      const exported = await unwrap(api.POST('/api/v1/adrs/exports', { body: { code, versionNo } }))
      const version = await unwrap(
        api.GET('/api/v1/adrs/{code}/versions/{versionNo}', { params: { path: { code, versionNo } } }),
      )
      return { exported, version }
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

  const { version, exported } = result
  const mark = t('print.watermark', {
    name: exported.exporter.name,
    at: formatKstDateTime(exported.exportedAt),
    id: exported.exportId.slice(0, 8),
  })
  const scope =
    version.scope.kind === 'common'
      ? t('list.common')
      : (version.scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(' · ')
  const section = (title: string, body: React.ReactNode) => (
    <section className="break-inside-avoid">
      <h2 className="border-b pb-1 text-base font-black">{title}</h2>
      <div className="mt-2 text-sm">{body}</div>
    </section>
  )
  const list = (lines: string[]) =>
    lines.length === 0 ? (
      <p className="text-[#476996]">{t('detail.none')}</p>
    ) : (
      <ul className="list-disc pl-5">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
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
            <p className="mt-1 text-sm text-[#476996]">
              {version.citation} · {t(`status.${version.displayStatus}`)} · {version.area} · {scope}
              {version.systems.length > 0 ? ` · ${version.systems.map((s) => s.name).join(', ')}` : ''}
            </p>
            <p className="mt-2 text-xs text-[#476996]">{mark}</p>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 whitespace-nowrap print:hidden"
            onClick={() => window.print()}
          >
            <Printer aria-hidden className="size-4" />
            {t('print.print')}
          </Button>
        </header>

        {section(
          t('detail.decision'),
          version.decision ? (
            <>
              <p className="font-bold">{version.decision.optionName}</p>
              {version.decision.rationale ? (
                <Markdown source={version.decision.rationale} className="mt-1" />
              ) : null}
            </>
          ) : (
            <p className="text-[#476996]">{t('detail.noDecision')}</p>
          ),
        )}
        {version.exception
          ? section(
              t('detail.exception'),
              <>
                <p className="whitespace-pre-wrap">{version.exception.reason}</p>
                <p className="mt-1 text-xs text-[#476996]">
                  {version.exception.conflicts.map((c) => `${c.technology} (${c.citation})`).join(' · ')}
                </p>
              </>,
            )
          : null}
        {section(
          t('detail.context'),
          version.context ? (
            <Markdown source={version.context} />
          ) : (
            <p className="text-[#476996]">{t('detail.none')}</p>
          ),
        )}
        {section(t('detail.drivers'), list(version.drivers))}
        {section(
          t('detail.options'),
          <ol className="flex flex-col gap-3">
            {version.options.map((o) => (
              <li key={o.no} className="break-inside-avoid">
                <p className="font-bold">
                  {o.no}. {o.name}
                  {o.no === version.decision?.optionNo ? ` — ${t('detail.chosen')}` : ''}
                </p>
                {o.description ? <Markdown source={o.description} className="mt-1" /> : null}
                <div className="mt-1 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-bold text-[#476996]">{t('detail.pros')}</p>
                    {list(o.pros)}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#476996]">{t('detail.cons')}</p>
                    {list(o.cons)}
                  </div>
                </div>
              </li>
            ))}
          </ol>,
        )}
        {section(
          t('detail.consequences'),
          <div className="grid grid-cols-3 gap-4">
            {CONSEQUENCE_KEYS.map((key) => (
              <div key={key}>
                <p className="text-xs font-bold text-[#476996]">{t(`editor.consequences.${key}`)}</p>
                {list(version.consequences[key])}
              </div>
            ))}
          </div>,
        )}
        {section(
          t('detail.technologies'),
          <p>{version.technologies.map((x) => x.name).join(' · ') || t('detail.none')}</p>,
        )}
        {section(
          t('detail.grounds'),
          list(version.grounds.map((g) => `${g.citation} ${g.technology ?? g.name}`)),
        )}
        {version.supersedes.length > 0
          ? section(t('detail.supersedes'), list(version.supersedes.map((s) => `${s.code} ${s.title}`)))
          : null}
      </div>
    </div>
  )
}
