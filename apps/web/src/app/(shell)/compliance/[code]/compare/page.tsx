import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ComparePickers } from '@/features/compliance/compare/compare-pickers'
import { CompareResult } from '@/features/compliance/compare/compare-result'
import { selectComparison } from '@/features/compliance/compare/compare-selection'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'
import { paramReader } from '@/shared/lib/search-params'

export default async function ComplianceComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('compliance.views.compare'),
    serverApi(),
  ])
  const { data: detail } = await api.GET('/api/v1/compliance/assessments/{code}', {
    params: { path: { code } },
  })
  if (!detail) notFound()
  if (detail.kind === 'progress' || !detail.versions) redirect(routes.compliance.detail(code))
  const numbers = detail.versions.map((v) => v.versionNo)
  const selection = selectComparison(code, numbers, paramReader(query))
  const { a, b, other } = selection

  const [{ data: diff, error }, { data: siblings }] = await Promise.all([
    api.GET('/api/v1/compliance/assessments/{code}/compare', {
      params: { path: { code }, query: other ? { from: a, other } : { from: a, to: b } },
    }),
    api.GET('/api/v1/compliance/assessments', {
      params: { query: { systemId: detail.system.id, limit: 100 } },
    }),
  ])
  const others = (siblings?.items ?? []).filter((s) => s.code !== code && s.stage !== 'discarded')

  return (
    <main className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="flex w-full flex-col gap-6">
        <header className="flex flex-col gap-2">
          <Link
            href={routes.compliance.detail(code)}
            className="text-sm font-bold text-link underline-offset-4 hover:underline"
          >
            {code} {detail.title}
          </Link>
          <h1 className="text-2xl font-black text-brand">{t('title')}</h1>
          <p className="text-sm text-muted">{detail.system.name}</p>
        </header>

        <ComparePickers code={code} numbers={numbers} selection={selection} others={others} />

        {!diff ? (
          <p
            role="alert"
            className="rounded-xl border border-st-rejected/40 bg-st-rejected/8 px-4 py-3 text-sm"
          >
            {error.detail ?? t('failed')}
          </p>
        ) : (
          <CompareResult diff={diff} />
        )}
      </div>
    </main>
  )
}
