import type { Schemas } from '@tig/api-client'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { type CompareSelection, versionHref } from './compare-selection'

const chipClass = (on: boolean) =>
  cn(
    'grid h-8 min-w-10 place-items-center rounded-full border px-3 font-mono text-xs font-bold',
    on ? 'border-transparent bg-action text-white' : 'text-muted hover:text-foreground',
  )

export async function ComparePickers({
  code,
  numbers,
  selection,
  others,
}: {
  code: string
  numbers: number[]
  selection: CompareSelection
  others: Schemas['AssessmentPageDto']['items']
}) {
  const t = await getTranslations('compliance.views.compare')
  const { other } = selection
  const versionPicker = (key: 'a' | 'b', current: number) => (
    <nav aria-label={t(key === 'a' ? 'before' : 'after')} className="flex flex-wrap items-center gap-1.5">
      <span className="w-10 text-xs font-bold text-muted">{t(key === 'a' ? 'before' : 'after')}</span>
      {numbers.map((n) => (
        <Link
          key={n}
          href={versionHref(code, selection, key, n)}
          aria-current={n === current ? 'page' : undefined}
          className={chipClass(n === current)}
        >
          {`v${n}`}
        </Link>
      ))}
    </nav>
  )
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-surface p-4">
      <nav aria-label={t('mode')} className="flex flex-wrap items-center gap-1.5">
        <span className="w-10 text-xs font-bold text-muted">{t('with')}</span>
        <Link
          href={routes.compliance.compare(code)}
          aria-current={other ? undefined : 'page'}
          className={chipClass(!other)}
        >
          {t('versions')}
        </Link>
        {others.map((s) => (
          <Link
            key={s.code}
            href={routes.compliance.compare(code, { other: s.code })}
            aria-current={other === s.code ? 'page' : undefined}
            title={s.title}
            className={chipClass(other === s.code)}
          >
            {s.code}
            <span className="ml-1.5 font-sans font-medium opacity-80">{s.campaign?.name ?? t('adhoc')}</span>
          </Link>
        ))}
      </nav>
      {versionPicker('a', selection.a)}
      {other ? null : versionPicker('b', selection.b)}
    </div>
  )
}
