import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import type { Schemas } from '@tig/api-client'
import { serverApi } from '@/shared/lib/api/server'
import { cn } from '@/shared/lib/cn'
import { VersionDiff } from '@/shared/review/version-diff'

type Answer = Schemas['AnswerDto'] | null

/** 리뷰 버전 비교(005 FR-032): 제목·설계 요약은 글 대조, 근거·기술은 더해짐·빠짐, 응답은 항목별 이전 → 이후 */
export default async function ReviewComparePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, t, ta, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('reviews.compare'),
    getTranslations('reviews.answer'),
    serverApi(),
  ])
  const { data: detail } = await api.GET('/api/v1/reviews/{code}', { params: { path: { code } } })
  if (!detail) notFound()
  if (detail.kind === 'progress' || !detail.versions) redirect(`/reviews/${code}`)
  const numbers = detail.versions.map((v) => v.versionNo)
  const latest = numbers.at(-1) ?? 1
  const pick = (key: string, fallback: number) => {
    const n = Number(query[key])
    return numbers.includes(n) ? n : fallback
  }
  const b = pick('b', latest)
  const a = pick('a', numbers.filter((n) => n < b).at(-1) ?? b)
  const [{ data: diff }, { data: right }] = await Promise.all([
    api.GET('/api/v1/reviews/{code}/compare', { params: { path: { code }, query: { from: a, to: b } } }),
    api.GET('/api/v1/reviews/{code}/versions/{versionNo}', { params: { path: { code, versionNo: b } } }),
  ])
  if (!diff || !right) notFound()
  const question = (no: number) => right.checklist.items.find((i) => i.no === no)?.question ?? ''
  const answerText = (x: Answer) => (x?.answer ? ta(x.answer) : ta('none'))
  const nothing =
    diff.title.before === diff.title.after &&
    diff.summary.before === diff.summary.after &&
    diff.answers.length === 0 &&
    diff.grounds.added.length + diff.grounds.removed.length === 0 &&
    diff.technologies.added.length + diff.technologies.removed.length === 0

  const picker = (key: 'a' | 'b', current: number) => (
    <nav aria-label={t(key === 'a' ? 'before' : 'after')} className="flex flex-wrap items-center gap-1.5">
      <span className="w-10 text-xs font-bold text-muted">{t(key === 'a' ? 'before' : 'after')}</span>
      {numbers.map((n) => (
        <Link
          key={n}
          href={`/reviews/${code}/compare?a=${key === 'a' ? n : a}&b=${key === 'b' ? n : b}`}
          aria-current={n === current ? 'page' : undefined}
          className={cn(
            'grid h-8 min-w-10 place-items-center rounded-full border px-3 font-mono text-xs font-bold',
            n === current ? 'border-transparent bg-action text-white' : 'text-muted hover:text-foreground',
          )}
        >
          {`v${n}`}
        </Link>
      ))}
    </nav>
  )

  const changes = (label: string, list: Schemas['ListChangeDto']) =>
    list.added.length + list.removed.length > 0 ? (
      <div>
        <h2 className="text-xs font-bold tracking-wide text-muted">{label}</h2>
        <ul className="mt-1.5 flex flex-wrap gap-1.5 rounded-xl border bg-surface p-3.5 text-xs font-bold">
          {list.added.map((x) => (
            <li key={`+${x}`} className="rounded-full bg-st-accepted/12 px-2.5 py-1 text-st-accepted">
              + {x}
            </li>
          ))}
          {list.removed.map((x) => (
            <li
              key={`-${x}`}
              className="rounded-full bg-st-rejected/10 px-2.5 py-1 text-st-rejected line-through"
            >
              − {x}
            </li>
          ))}
        </ul>
      </div>
    ) : null

  return (
    <main className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="flex w-full flex-col gap-6">
        <header className="flex flex-col gap-2">
          <Link
            href={`/reviews/${code}`}
            className="text-sm font-bold text-link underline-offset-4 hover:underline"
          >
            {code} {detail.title}
          </Link>
          <h1 className="text-2xl font-black text-brand">{t('title')}</h1>
        </header>
        <div className="flex flex-col gap-2 rounded-2xl border bg-surface p-4">
          {picker('a', a)}
          {picker('b', b)}
        </div>
        {nothing ? (
          <p className="text-sm text-muted">{t('noChange')}</p>
        ) : (
          <div className="flex flex-col gap-5">
            <VersionDiff
              emptyLabel=""
              fields={[
                { key: 'title', label: t('fieldTitle'), ...diff.title },
                { key: 'summary', label: t('summary'), ...diff.summary },
              ]}
            />
            {changes(t('grounds'), diff.grounds)}
            {changes(t('technologies'), diff.technologies)}
            {diff.answers.length > 0 ? (
              <div>
                <h2 className="text-xs font-bold tracking-wide text-muted">{t('answers')}</h2>
                <ol className="mt-1.5 flex flex-col divide-y rounded-xl border bg-surface">
                  {diff.answers.map((c) => (
                    <li key={c.itemNo} className="flex flex-col gap-1.5 p-3.5 text-sm">
                      <p className="font-bold">
                        <span className="mr-1.5 text-muted tabular-nums">#{c.itemNo}</span>
                        {question(c.itemNo)}
                      </p>
                      <p className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">
                          {answerText(c.before)}
                        </span>
                        <ArrowRight aria-hidden className="size-3.5 text-muted" />
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">
                          {answerText(c.after)}
                        </span>
                      </p>
                      {(c.before?.note ?? '') !== (c.after?.note ?? '') ? (
                        <VersionDiff
                          emptyLabel=""
                          fields={[
                            {
                              key: `note-${c.itemNo}`,
                              label: t('note'),
                              before: c.before?.note ?? '',
                              after: c.after?.note ?? '',
                            },
                          ]}
                        />
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </main>
  )
}
