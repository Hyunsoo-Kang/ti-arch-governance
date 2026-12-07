'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { LISTBOX_STYLE, SpringDropdown } from '@/shared/ui/motion/spring-dropdown'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { QueryError } from '@/shared/ui/query-error'
import { baselineQueries } from './queries'

type Reference = Schemas['ReferenceDto']
type Path = { code: string; versionNo: number }

/** 범위를 덮는 승인 원칙만 후보로 나온다 */
export function GroundsPicker({
  path,
  value,
  current,
  disabled,
  onChange,
}: {
  path: Path
  value: string[]
  current: Reference[]
  disabled: boolean
  onChange: (citations: string[]) => void
}) {
  const t = useTranslations('baselines.editor.grounds')
  const [q, setQ] = useState('')
  const [focused, setFocused] = useState(false)
  const candidates = useQuery({
    ...baselineQueries.groundsCandidates(path, q.trim()),
    enabled: focused && !disabled,
  })
  const byCitation = new Map(current.map((r) => [r.citation, r]))
  const options = (candidates.data ?? []).filter((c) => !value.includes(c.citation))
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-black text-brand">{t('label')}</p>
      <p className="text-xs text-muted">{t('hint')}</p>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((citation) => {
            const ref = byCitation.get(citation)
            const stale = ref && ref.state !== 'current'
            return (
              <li
                key={citation}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs',
                  stale && 'border-st-needs/50',
                )}
              >
                <span className="font-mono font-bold">{citation}</span>
                {ref?.name ? <span className="max-w-48 truncate text-muted">{ref.name}</span> : null}
                {stale ? <span className="font-medium text-st-needs">{t('stale')}</span> : null}
                {ref && ref.latestVersionNo && ref.latestVersionNo > ref.versionNo ? (
                  <span className="text-muted">{t('latest', { version: ref.latestVersionNo })}</span>
                ) : null}
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={t('remove', { citation })}
                  onClick={() => onChange(value.filter((c) => c !== citation))}
                  className="grid size-6 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            )
          })}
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
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 150)}
            onChange={(event) => setQ(event.target.value)}
            trailing={<Search aria-hidden className="size-4 text-muted" />}
          />
          {focused && candidates.isError ? (
            <div
              onPointerDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-full z-20 mt-1 rounded-xl border bg-background p-1 shadow-card"
            >
              <QueryError query={candidates} compact />
            </div>
          ) : focused && options.length > 0 ? (
            <ul
              onPointerDown={(event) => event.preventDefault()}
              style={LISTBOX_STYLE}
              className="absolute inset-x-0 top-full z-20 mt-1 overflow-y-auto overscroll-contain rounded-xl border bg-background p-1 shadow-card"
            >
              {options.map((c) => (
                <li key={c.citation}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange([...value, c.citation])
                      setQ('')
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2"
                  >
                    <span className="font-mono text-xs font-bold">{c.citation}</span>
                    <span className="truncate">{c.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  )
}

/** 부문 범위일 때만, 같은 영역 전사 공통 승인 기준선 중 하나 */
export function BasePicker({
  path,
  value,
  scopeKind,
  disabled,
  onChange,
}: {
  path: Path
  value: string | null
  scopeKind: string
  disabled: boolean
  onChange: (citation: string | null) => void
}) {
  const t = useTranslations('baselines.editor.base')
  const candidates = useQuery({ ...baselineQueries.baseCandidates(path), enabled: scopeKind === 'divisions' })
  const options = [
    { value: 'none', label: t('none') },
    ...(candidates.data ?? []).map((c) => ({ value: c.citation, label: `${c.citation} ${c.name}` })),
    ...(value && !(candidates.data ?? []).some((c) => c.citation === value) ? [{ value, label: value }] : []),
  ]
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-black text-brand">{t('label')}</p>
      <p className="text-xs text-muted">{scopeKind === 'common' ? t('commonOnly') : t('hint')}</p>
      {scopeKind === 'divisions' ? (
        <div>
          <SpringDropdown
            size="sm"
            label={t('label')}
            placeholder={t('select')}
            value={value ?? 'none'}
            disabled={disabled}
            options={options}
            onChange={(next) => onChange(next === 'none' ? null : next)}
          />
          <QueryError query={candidates} compact />
        </div>
      ) : null}
    </div>
  )
}
