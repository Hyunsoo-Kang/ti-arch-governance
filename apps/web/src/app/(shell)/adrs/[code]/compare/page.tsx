import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { consequencesText, decisionText, linesText, optionsText } from '@/features/adrs/adr-text'
import { VersionDiff } from '@/shared/review/version-diff'
import type { Schemas } from '@tig/api-client'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'

/** ADR 버전 비교(004 FR-018): 항목마다 이전·이후 글을 줄 단위로 대조한다 */
export default async function AdrComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('adrs'),
    serverApi(),
  ])
  const [{ data: detail }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/adrs/{code}', { params: { path: { code } } }),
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
    api.GET('/api/v1/adrs/{code}/versions/{versionNo}', { params: { path: { code, versionNo } } })
  const [{ data: left }, { data: right }] = await Promise.all([load(a), load(b)])
  if (!left || !right) notFound()
  const names = Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))
  type Version = Schemas['AdrVersionDto']
  const scopeText = (v: Version) =>
    v.scope.kind === 'common' ? t('list.common') : (v.scope.codes ?? []).map((c) => names[c] ?? c).join(', ')
  const optionLabels = { pros: t('detail.pros'), cons: t('detail.cons'), chosen: t('detail.chosen') }
  const consequenceLabels = {
    positive: t('editor.consequences.positive'),
    negative: t('editor.consequences.negative'),
    risks: t('editor.consequences.risks'),
  }
  const field = (key: string, label: string, of: (v: Version) => string) => ({
    key,
    label,
    before: of(left),
    after: of(right),
  })
  const fields = [
    field('title', t('compare.fields.title'), (v) => v.title),
    field('scope', t('editor.scope.label'), scopeText),
    field('context', t('compare.fields.context'), (v) => v.context),
    field('drivers', t('compare.fields.drivers'), (v) => linesText(v.drivers)),
    field('options', t('compare.fields.options'), (v) => optionsText(v, optionLabels)),
    field('decision', t('compare.fields.decision'), decisionText),
    field('consequences', t('compare.fields.consequences'), (v) => consequencesText(v, consequenceLabels)),
    field('technologies', t('compare.fields.technologies'), (v) =>
      v.technologies.map((x) => x.name).join(', '),
    ),
    field('systems', t('compare.fields.systems'), (v) => v.systems.map((x) => x.name).join(', ')),
    field('grounds', t('compare.fields.grounds'), (v) => v.grounds.map((g) => g.citation).join(', ')),
    field('supersedes', t('detail.supersedes'), (v) => v.supersedes.map((s) => s.code).join(', ')),
  ]
  const picker = (key: 'a' | 'b', current: number) => (
    <nav aria-label={t(`compare.${key}`)} className="flex flex-wrap items-center gap-1.5">
      <span className="w-10 text-xs font-bold text-muted">{t(`compare.${key}`)}</span>
      {numbers.map((n) => (
        <Link
          key={n}
          href={`/adrs/${code}/compare?a=${key === 'a' ? n : a}&b=${key === 'b' ? n : b}`}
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
  const decisionChanged = left.decision?.optionNo !== right.decision?.optionNo
  return (
    <main className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <Link
            href={`/adrs/${code}`}
            className="text-sm font-bold text-link underline-offset-4 hover:underline"
          >
            {code} {detail.current.title}
          </Link>
          <h1 className="text-2xl font-black text-brand">{t('compare.title', { a, b })}</h1>
          <p className="text-xs text-muted">{t('compare.legend')}</p>
        </header>
        <div className="flex flex-col gap-2 rounded-2xl border bg-surface p-4">
          {picker('a', a)}
          {picker('b', b)}
        </div>
        {decisionChanged && a !== b ? (
          <p
            role="status"
            className="rounded-xl border border-st-needs/40 bg-st-needs/8 px-4 py-2.5 text-sm font-bold"
          >
            {t('compare.decisionChanged')}
          </p>
        ) : null}
        <VersionDiff fields={fields} emptyLabel={t('compare.same')} />
      </div>
    </main>
  )
}
