'use client'

import type { Schemas } from '@tig/api-client'
import { Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { QueryError } from '@/shared/ui/query-error'
import { useRelatedSearch } from '../queries'

export function RelatedPicker({
  code,
  value,
  onChange,
  disabled,
}: {
  code: string
  value: Schemas['PrincipleVersionDto']['related']
  onChange: (citations: string[]) => void
  disabled: boolean
}) {
  const t = useTranslations('principles.editor.related')
  const [q, setQ] = useState('')
  const term = q.trim()
  const results = useRelatedSearch(term)
  const citations = value.map((l) => l.citation)
  const options = (results.data?.items ?? []).filter(
    (item) => item.code !== code && item.approvedVersionNo !== null,
  )
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-black text-brand">{t('label')}</p>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((link) => (
            <li
              key={link.citation}
              className="inline-flex items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs"
            >
              <span className="font-mono font-bold">{link.citation}</span>
              {link.title ? <span className="max-w-48 truncate text-muted">{link.title}</span> : null}
              <button
                type="button"
                disabled={disabled}
                aria-label={t('remove', { citation: link.citation })}
                onClick={() => onChange(citations.filter((c) => c !== link.citation))}
                className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted">{t('none')}</p>
      )}
      {disabled ? null : (
        <div className="relative max-w-md">
          <SpringyInput
            size="sm"
            label={t('search')}
            value={q}
            onChange={(event) => setQ(event.target.value)}
            trailing={<Search aria-hidden className="size-4 text-muted" />}
          />
          {term && results.isError ? (
            <QueryError
              query={results}
              compact
              className="absolute inset-x-0 top-full z-10 mt-1 rounded-xl border bg-background shadow-card"
            />
          ) : term && options.length > 0 ? (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border bg-background shadow-card">
              {options.map((item) => {
                const citation = `${item.code}@v${item.approvedVersionNo}`
                const picked = citations.includes(citation)
                return (
                  <li key={item.code}>
                    <button
                      type="button"
                      disabled={picked}
                      onClick={() => {
                        onChange([...citations, citation])
                        setQ('')
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface-2 disabled:opacity-50"
                    >
                      <span className="font-mono text-xs font-bold">{citation}</span>
                      <span className="truncate">{item.title}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  )
}
