import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { BaselineItemDiff } from '@/features/baselines/baseline-diff'
import { VersionDiff } from '@/shared/review/version-diff'
import { serverApi } from '@/shared/lib/api/server'
import { withClientNames } from '@/shared/clients/server-names'
import { cn } from '@/shared/lib/cn'
import { scopeLabelOf } from '@/shared/lib/divisions'
import { routes } from '@/shared/lib/routes'

export default async function BaselineComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('baselines'),
    serverApi(),
  ])
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/baselines/{code}', { params: { path: { code } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!detail) notFound()
  const numbers = detail.versions.map((v) => v.versionNo)
  const latest = numbers.at(-1) ?? 1
  const pick = (key: string, fallback: number) => {
    const n = Number(query[key])
    return numbers.includes(n) ? n : fallback
  }
  const b = pick('b', latest)
  const a = pick('a', numbers.filter((n) => n < b).at(-1) ?? b)
  const load = (versionNo: number) =>
    api.GET('/api/v1/baselines/{code}/versions/{versionNo}', { params: { path: { code, versionNo } } })
  const [{ data: left }, { data: right }] = await Promise.all([load(a), load(b)])
  if (!left || !right) notFound()
  const names = await withClientNames(
    api,
    Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name])),
    [left.scope, right.scope],
  )
  const scopeText = (v: typeof left) => scopeLabelOf(v.scope, names, t('editor.scope.common'), ', ')
  const fields = [
    { key: 'name', label: t('editor.name'), before: left.name, after: right.name },
    {
      key: 'overview',
      label: t('editor.field.overview.label'),
      before: left.overview,
      after: right.overview,
    },
    { key: 'scope', label: t('editor.scope.label'), before: scopeText(left), after: scopeText(right) },
    {
      key: 'grounds',
      label: t('compare.grounds'),
      before: left.grounds.map((g) => g.citation).join(', '),
      after: right.grounds.map((g) => g.citation).join(', '),
    },
    {
      key: 'base',
      label: t('compare.base'),
      before: left.base?.citation ?? '',
      after: right.base?.citation ?? '',
    },
  ]
  const picker = (key: 'a' | 'b', current: number) => (
    <nav aria-label={t(`compare.${key}`)} className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-bold text-muted">{t(`compare.${key}`)}</span>
      {numbers.map((n) => (
        <Link
          key={n}
          href={routes.baselines.compare(code, { a: key === 'a' ? n : a, b: key === 'b' ? n : b })}
          aria-current={n === current ? 'page' : undefined}
          className={cn(
            'grid h-8 min-w-10 place-items-center rounded-full border px-3 font-mono text-xs font-bold',
            n === current ? 'border-transparent bg-action text-white' : 'text-muted hover:text-foreground',
          )}
        >
          {t('detail.versionLabel', { versionNo: n })}
        </Link>
      ))}
    </nav>
  )
  return (
    <main className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="flex w-full flex-col gap-6">
        <header className="flex flex-col gap-2">
          <Link
            href={routes.baselines.detail(code)}
            className="text-sm font-bold text-link underline-offset-4 hover:underline"
          >
            {code}
          </Link>
          <h1 className="text-2xl font-black text-brand">{t('compare.title', { a, b })}</h1>
          <p className="text-xs text-muted">{t('compare.legend')}</p>
        </header>
        <div className="flex flex-col gap-2 rounded-2xl border bg-surface p-4">
          {picker('a', a)}
          {picker('b', b)}
        </div>
        <VersionDiff fields={fields} emptyLabel={t('compare.same')} />
        <section aria-labelledby="item-diff" className="flex flex-col gap-2">
          <h2 id="item-diff" className="text-xs font-bold tracking-wide text-muted">
            {t('compare.items')}
          </h2>
          <BaselineItemDiff left={left.items} right={right.items} />
        </section>
      </div>
    </main>
  )
}
