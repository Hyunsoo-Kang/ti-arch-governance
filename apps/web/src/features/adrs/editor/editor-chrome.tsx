'use client'

import { AlertTriangle, Info } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import type { Version } from './draft'

export function Problems({ problems }: { problems: Version['problems'] }) {
  const t = useTranslations('adrs.editor.problems')
  if (problems.length === 0) return null
  return (
    <section aria-labelledby="adr-problems" className="flex flex-col gap-2 rounded-2xl border bg-surface p-4">
      <p id="adr-problems" className="text-sm font-bold text-brand">
        {t('title')}
      </p>
      <ul className="flex flex-col gap-1.5">
        {problems.map((p) => (
          <li
            key={p.type}
            className={cn('flex items-start gap-2 text-sm', p.blocking ? 'text-danger' : 'text-muted')}
          >
            {p.blocking ? (
              <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            ) : (
              <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            )}
            <span>
              {p.blocking ? null : <span className="mr-1 font-bold">{t('warning')}</span>}
              {p.message}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function FieldErrorList({ errors }: { errors: [string, string][] }) {
  if (errors.length === 0) return null
  return (
    <ul role="alert" className="flex flex-col gap-1 text-xs text-danger">
      {errors.map(([field, message]) => (
        <li key={field}>
          <span className="font-mono">{field}</span> · {message}
        </li>
      ))}
    </ul>
  )
}
