'use client'

import { useScopeNames } from '@/shared/clients/queries'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { scopeLabelOf } from '@/shared/lib/divisions'
import { Markdown } from '@/shared/ui/markdown/markdown'
import { PrintSection, PrintSheet, PrintStatus, usePrintLoad } from '@/shared/ui/print-sheet'

const CONSEQUENCE_KEYS = ['positive', 'negative', 'risks'] as const

/** 서버에 반출 기록을 남긴 뒤에만 내용을 그리고 워터마크를 찍는다 */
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
  const [load] = useState(() => async () => {
    const exported = await unwrap(api.POST('/api/v1/adrs/exports', { body: { code, versionNo } }))
    const version = await unwrap(
      api.GET('/api/v1/adrs/{code}/versions/{versionNo}', { params: { path: { code, versionNo } } }),
    )
    return { exported, version }
  })
  const { result, error } = usePrintLoad(load, `${code}@${versionNo}`)
  if (!result) return <PrintStatus error={error} preparing={t('print.preparing')} />

  const { version, exported } = result
  const mark = t('print.watermark', {
    name: exported.exporter.name,
    at: formatKstDateTime(exported.exportedAt),
    id: exported.exportId.slice(0, 8),
  })
  const scopeNames = useScopeNames(divisionNames)
  const scope = scopeLabelOf(version.scope, scopeNames, t('list.common'))
  const section = (title: string, body: ReactNode) => (
    <PrintSection title={title} className="break-inside-avoid">
      {body}
    </PrintSection>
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
    <PrintSheet
      mark={mark}
      eyebrow={t('print.eyebrow')}
      title={version.title}
      meta={
        <>
          {version.citation} · {t(`status.${version.displayStatus}`)} · {version.area} · {scope}
          {version.systems.length > 0 ? ` · ${version.systems.map((s) => s.name).join(', ')}` : ''}
        </>
      }
      printLabel={t('print.print')}
    >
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
    </PrintSheet>
  )
}
