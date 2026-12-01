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
import { LEVELS } from './level-badge'

type Result = Schemas['BaselineExportResultDto']
type Radar = Schemas['RadarDto']
type Version = Schemas['BaselineVersionDto']
type Area = 'AA' | 'TA' | 'DA'
type Division = 'FIN' | 'AIR' | 'LOG' | 'MOB'

export type PrintTarget =
  { kind: 'radar'; area?: Area; division?: Division } | { kind: 'baseline'; code: string; versionNo: number }

/** 반출(FR-027): 서버에 반출 기록을 남긴 뒤에만 내용을 그리고 워터마크를 찍는다(002 P9와 같은 방식). */
export function BaselinePrint({
  target,
  divisionNames,
}: {
  target: PrintTarget
  divisionNames: Record<string, string>
}) {
  const t = useTranslations('baselines.print')
  const tl = useTranslations('baselines.levels')
  const tr = useTranslations('baselines.radar')
  const problem = useProblemMessage()
  const [result, setResult] = useState<{ exported: Result; radar?: Radar; version?: Version } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const run = async () => {
      if (target.kind === 'radar') {
        const exported = await unwrap(
          api.POST('/api/v1/baselines/exports', {
            body: {
              kind: 'radar',
              ...(target.area ? { area: target.area } : {}),
              ...(target.division ? { division: target.division } : {}),
            },
          }),
        )
        const radar = await unwrap(
          api.GET('/api/v1/baselines/radar', {
            params: {
              query: {
                ...(target.area ? { area: target.area } : {}),
                ...(target.division ? { division: target.division } : {}),
              },
            },
          }),
        )
        return { exported, radar }
      }
      const exported = await unwrap(
        api.POST('/api/v1/baselines/exports', {
          body: { kind: 'baseline', baselineCode: target.code, versionNo: target.versionNo },
        }),
      )
      const version = await unwrap(
        api.GET('/api/v1/baselines/{code}/versions/{versionNo}', {
          params: { path: { code: target.code, versionNo: target.versionNo } },
        }),
      )
      return { exported, version }
    }
    run().then(setResult, (cause: unknown) => setError(problem(cause)))
  }, [target, problem])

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
    name: result.exported.exporter.name,
    at: formatKstDateTime(result.exported.exportedAt),
    id: result.exported.exportId.slice(0, 8),
  })
  const title = target.kind === 'radar' ? tr('title') : (result.version?.name ?? '')
  const subtitle =
    target.kind === 'radar'
      ? t('filters', {
          area: target.area ?? tr('all'),
          division: target.division ? (divisionNames[target.division] ?? target.division) : tr('all'),
        })
      : result.version?.citation

  return (
    <div className="print-sheet bg-white text-[#0b1437]">
      <div className="print-mark print-mark-top">{mark}</div>
      <div className="print-mark print-mark-bottom">{mark}</div>
      <div className="mx-auto flex max-w-4xl flex-col gap-8 px-8 py-12">
        <header className="flex items-start justify-between gap-6 border-b pb-6">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-[#1e64dc]">{t('eyebrow')}</p>
            <h1 className="mt-2 text-3xl font-black">{title}</h1>
            <p className="mt-1 text-sm text-[#476996]">{subtitle}</p>
            <p className="mt-2 text-xs text-[#476996]">{mark}</p>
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

        {result.radar
          ? result.radar.categories.map(({ category, cells }) => (
              <section key={category.id} className="break-inside-avoid">
                <h2 className="border-b pb-1 text-lg font-black">
                  {category.parent ? `${category.parent.label} › ` : ''}
                  {category.label}
                </h2>
                <dl className="mt-2 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
                  {LEVELS.filter((level) => cells[level].length > 0).map((level) => (
                    <div key={level} className="contents">
                      <dt className="font-bold">{tl(level)}</dt>
                      <dd>
                        {cells[level]
                          .map(
                            (e) =>
                              `${e.technology.name} ${e.versionLabel}${e.specs.length > 0 ? ` [${e.specs.map((sp) => sp.display).join(', ')}]` : ''} (${e.source.code}${e.conflict ? ` · ${tr('conflict')}` : ''})`,
                          )
                          .join(' · ')}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))
          : null}

        {result.version ? (
          <>
            {result.version.overview ? (
              <Markdown source={result.version.overview} className="text-sm" />
            ) : null}
            {result.version.grounds.length > 0 ? (
              <p className="text-sm">
                <span className="font-bold">{t('grounds')}</span>{' '}
                {result.version.grounds.map((g) => `${g.citation} ${g.name}`).join(' · ')}
              </p>
            ) : null}
            <table className="w-full border-collapse text-sm">
              <tbody>
                {result.version.items.map((item) => (
                  <tr key={item.citation} className="break-inside-avoid border-b align-top">
                    <td className="w-12 py-1.5 font-mono text-xs">
                      {item.origin === 'inherited' ? '' : `#${item.no}`}
                    </td>
                    <td className="py-1.5">
                      <span className="font-bold">{item.technology.name}</span>
                      {item.specs.length > 0 ? (
                        <span className="block text-xs text-[#476996]">
                          {item.specs.map((sp) => sp.display).join(' · ')}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-1.5">{item.versionLabel}</td>
                    <td className="py-1.5">{tl(item.level)}</td>
                    <td className="py-1.5 text-xs text-[#476996]">
                      {item.category.parent ? `${item.category.parent.label} › ` : ''}
                      {item.category.label}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}
      </div>
    </div>
  )
}
