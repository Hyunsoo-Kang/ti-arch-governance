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

type Result = Schemas['ExportResultDto']
type ScopeCode = 'FIN' | 'AIR' | 'LOG' | 'MOB'
const FIELDS = ['statement', 'rationale', 'implications'] as const
const AREA_OF = /^PRN-(AA|TA|DA)-/

export function PrintLayout({
  code,
  division,
  divisionNames,
}: {
  code?: string
  division?: ScopeCode
  divisionNames: Record<string, string>
}) {
  const t = useTranslations('principles.print')
  const tp = useTranslations('principles')
  const problem = useProblemMessage()
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    unwrap(
      api.POST('/api/v1/principles/exports', {
        body: { ...(code ? { code } : {}), ...(division ? { division } : {}) },
      }),
    ).then(setResult, (cause: unknown) => setError(problem(cause)))
  }, [code, division, problem])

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
        {t('preparing')}
      </main>
    )

  const mark = t('watermark', {
    name: result.exporter.name,
    at: formatKstDateTime(result.exportedAt),
    id: result.exportId.slice(0, 8),
  })
  const areas = (['AA', 'TA', 'DA'] as const)
    .map((area) => ({ area, entries: result.entries.filter((e) => AREA_OF.exec(e.code)?.[1] === area) }))
    .filter((a) => a.entries.length > 0)

  return (
    <div className="print-sheet bg-white text-[#0b1437]">
      <div className="print-mark print-mark-top">{mark}</div>
      <div className="print-mark print-mark-bottom">{mark}</div>
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-8 py-12">
        <header className="flex items-start justify-between gap-6 border-b pb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-[#1e64dc]">{t('eyebrow')}</p>
            <h1 className="mt-2 text-3xl font-black">
              {code ? result.entries[0]?.name : tp('catalog.title')}
            </h1>
            <p className="mt-2 text-sm text-[#476996]">{mark}</p>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0 whitespace-nowrap print:hidden"
            onClick={() => window.print()}
          >
            <Printer aria-hidden className="size-4" />
            {t('again')}
          </Button>
        </header>
        {areas.map(({ area, entries }) => (
          <section key={area} className="flex flex-col gap-8">
            {code ? null : (
              <h2 className="border-b pb-2 text-2xl font-black">{tp(`catalog.area.${area}`)}</h2>
            )}
            {entries.map((entry, i) => (
              <article key={entry.code} className="break-inside-avoid">
                <p className="font-mono text-xs text-[#476996]">
                  {entry.citation} ·{' '}
                  {entry.scope.kind === 'common'
                    ? tp('editor.scope.common')
                    : (entry.scope.codes ?? []).map((c) => divisionNames[c] ?? c).join(' · ')}
                </p>
                <h3 className="mt-1 text-xl font-black">
                  {code ? entry.name : tp('catalog.numbered', { n: i + 1, name: entry.name })}
                </h3>
                {FIELDS.map((field) => (
                  <div key={field} className="mt-3">
                    <h4 className="text-xs font-black tracking-wide text-[#476996]">
                      {tp(`editor.field.${field}.label`)}
                    </h4>
                    <Markdown source={entry[field]} className="mt-1 text-sm" />
                  </div>
                ))}
              </article>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
