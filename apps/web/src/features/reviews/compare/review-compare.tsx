import type { Schemas } from '@tig/api-client'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { VersionDiff } from '@/shared/review/version-diff'
import { isUnchanged } from './compare-versions'

type Answer = Schemas['AnswerDto'] | null

export async function ReviewCompare({
  code,
  title,
  numbers,
  a,
  b,
  diff,
  right,
}: {
  code: string
  title: string
  numbers: number[]
  a: number
  b: number
  diff: Schemas['ReviewCompareDto']
  right: Schemas['ReviewVersionDto']
}) {
  const [t, ta] = await Promise.all([getTranslations('reviews.compare'), getTranslations('reviews.answer')])
  const question = (no: number) => right.checklist.items.find((i) => i.no === no)?.question ?? ''
  const answerText = (x: Answer) => (x?.answer ? ta(x.answer) : ta('none'))
  const nothing = isUnchanged(diff)

  const picker = (key: 'a' | 'b', current: number) => (
    <nav aria-label={t(key === 'a' ? 'before' : 'after')} className="flex flex-wrap items-center gap-1.5">
      <span className="w-10 text-xs font-bold text-muted">{t(key === 'a' ? 'before' : 'after')}</span>
      {numbers.map((n) => (
        <Link
          key={n}
          href={routes.reviews.compare(code, { a: key === 'a' ? n : a, b: key === 'b' ? n : b })}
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
            href={routes.reviews.detail(code)}
            className="text-sm font-bold text-link underline-offset-4 hover:underline"
          >
            {code} {title}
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
