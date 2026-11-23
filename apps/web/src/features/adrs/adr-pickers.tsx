'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { Skeleton } from '@/shared/ui/skeleton'

type Path = { code: string; versionNo: number }
type Ground = Schemas['AdrGroundDto']
type Supersede = Schemas['AdrSupersedeDto']

const LEVEL_TONE: Record<string, string> = {
  standard: 'text-st-accepted',
  allowed: 'text-link',
  sunset: 'text-st-needs',
  prohibited: 'text-st-rejected',
}

/** 고른 인용 칩 + 검색 드롭다운 공통 틀 */
function PickerShell({
  label,
  hint,
  search,
  empty,
  chips,
  disabled,
  q,
  onQ,
  focused,
  onFocused,
  pending,
  children,
}: {
  label: string
  hint: string
  search: string
  empty: string
  chips: ReactNode[]
  disabled: boolean
  q: string
  onQ: (q: string) => void
  focused: boolean
  onFocused: (on: boolean) => void
  pending: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-black text-brand">{label}</p>
      <p className="-mt-1 text-xs text-muted">{hint}</p>
      {chips.length > 0 ? (
        <ul className="flex flex-wrap gap-2">{chips}</ul>
      ) : (
        <p className="text-xs text-muted">{empty}</p>
      )}
      {disabled ? null : (
        <div className="relative max-w-xl">
          <SpringyInput
            size="sm"
            label={search}
            value={q}
            onFocus={() => onFocused(true)}
            onBlur={() => window.setTimeout(() => onFocused(false), 150)}
            onChange={(event) => onQ(event.target.value)}
            trailing={<Search aria-hidden className="size-4 text-muted" />}
          />
          {focused ? (
            <div
              onPointerDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border bg-background p-1 shadow-card"
            >
              {pending ? (
                <div className="flex flex-col gap-1 p-1">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex h-9 items-center gap-2 px-2">
                      <Skeleton className="h-3 w-[96px]" />
                      <Skeleton className={i % 2 ? 'h-3 w-[140px]' : 'h-3 w-[180px]'} />
                    </div>
                  ))}
                </div>
              ) : (
                children
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

function Chip({
  citation,
  name,
  extra,
  warn,
  removeLabel,
  disabled,
  onRemove,
}: {
  citation: string
  name?: string | null
  extra?: ReactNode
  warn?: boolean
  removeLabel: string
  disabled: boolean
  onRemove: () => void
}) {
  return (
    <li
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs',
        warn && 'border-st-needs/50',
      )}
    >
      <span className="font-mono font-bold whitespace-nowrap">{citation}</span>
      {name ? <span className="max-w-56 truncate text-muted">{name}</span> : null}
      {extra}
      {disabled ? (
        <span className="w-2" />
      ) : (
        <button
          type="button"
          aria-label={removeLabel}
          onClick={onRemove}
          className="grid size-6 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </li>
  )
}

/**
 * 근거(004 FR-004): 승인된 원칙 버전(PRN@vN) 또는 기준선 항목(BSL@vN #n)을 인용한다.
 * 기준선은 항목 단위로 고르며, 항목의 채택 수준을 함께 보여 준다.
 */
export function AdrGroundsPicker({
  path,
  value,
  current,
  disabled,
  onChange,
}: {
  path: Path
  value: string[]
  current: Ground[]
  disabled: boolean
  onChange: (citations: string[]) => void
}) {
  const t = useTranslations('adrs.editor.grounds')
  const tl = useTranslations('baselines.levels')
  const [q, setQ] = useState('')
  const [focused, setFocused] = useState(false)
  const term = q.trim()
  const candidates = useQuery({
    queryKey: ['adr-grounds-candidates', path.code, path.versionNo, term],
    enabled: focused && !disabled,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/adrs/{code}/versions/{versionNo}/grounds-candidates', {
          params: { path, query: term ? { q: term } : {} },
        }),
      ),
  })
  const byCitation = new Map(current.map((g) => [g.citation, g]))
  const pick = (citation: string) => {
    onChange([...value, citation])
    setQ('')
  }
  const list = candidates.data ?? []

  return (
    <PickerShell
      label={t('label')}
      hint={t('hint')}
      search={t('search')}
      empty={t('empty')}
      disabled={disabled}
      q={q}
      onQ={setQ}
      focused={focused}
      onFocused={setFocused}
      pending={candidates.isPending}
      chips={value.map((citation) => {
        const ref = byCitation.get(citation)
        return (
          <Chip
            key={citation}
            citation={citation}
            name={ref ? (ref.technology ?? ref.name) : null}
            warn={ref ? ref.state !== 'current' : false}
            extra={
              ref?.level ? (
                <span className={cn('font-bold', LEVEL_TONE[ref.level])}>{tl(ref.level)}</span>
              ) : null
            }
            disabled={disabled}
            removeLabel={t('remove', { citation })}
            onRemove={() => onChange(value.filter((c) => c !== citation))}
          />
        )
      })}
    >
      {list.length === 0 ? (
        <p className="px-3 py-2 text-sm text-muted">{t('noResults')}</p>
      ) : (
        <ul>
          {list.map((c) =>
            c.kind === 'principle' ? (
              value.includes(c.citation) ? null : (
                <li key={c.citation}>
                  <button
                    type="button"
                    onClick={() => pick(c.citation)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2"
                  >
                    <span className="rounded bg-surface-2 px-1.5 text-[11px] font-bold text-muted">
                      {t('principles')}
                    </span>
                    <span className="font-mono text-xs font-bold">{c.citation}</span>
                    <span className="truncate">{c.name}</span>
                  </button>
                </li>
              )
            ) : (
              <li key={c.citation} className="py-1">
                <p className="flex items-center gap-2 px-3 py-1 text-xs text-muted">
                  <span className="rounded bg-surface-2 px-1.5 text-[11px] font-bold">{t('baselines')}</span>
                  <span className="font-mono font-bold">{c.citation}</span>
                  <span className="truncate">{c.name}</span>
                </p>
                <ul>
                  {c.items
                    .filter((item) => !value.includes(item.citation))
                    .map((item) => (
                      <li key={item.citation}>
                        <button
                          type="button"
                          onClick={() => pick(item.citation)}
                          className="flex w-full items-center gap-2 rounded-lg py-1.5 pr-3 pl-6 text-left text-sm hover:bg-surface-2"
                        >
                          <span className="font-mono text-xs text-muted">#{item.itemNo}</span>
                          <span className="truncate font-medium">{item.technology.name}</span>
                          <span className={cn('ml-auto text-xs font-bold', LEVEL_TONE[item.level])}>
                            {tl(item.level)}
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
              </li>
            ),
          )}
        </ul>
      )}
    </PickerShell>
  )
}

/** 대체할 ADR(004 FR-012): 같은 범위에서 볼 수 있는 승인된 ADR 중 고른다 */
export function SupersedesPicker({
  path,
  value,
  current,
  disabled,
  onChange,
}: {
  path: Path
  value: string[]
  current: Supersede[]
  disabled: boolean
  onChange: (codes: string[]) => void
}) {
  const t = useTranslations('adrs.editor.supersedes')
  const [q, setQ] = useState('')
  const [focused, setFocused] = useState(false)
  const term = q.trim()
  const candidates = useQuery({
    queryKey: ['adr-supersede-candidates', path.code, path.versionNo, term],
    enabled: focused && !disabled,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/adrs/{code}/versions/{versionNo}/supersede-candidates', {
          params: { path, query: term ? { q: term } : {} },
        }),
      ),
  })
  const byCode = new Map(current.map((s) => [s.code, s]))
  const list = (candidates.data ?? []).filter((c) => !value.includes(c.code))

  return (
    <PickerShell
      label={t('label')}
      hint={t('hint')}
      search={t('search')}
      empty={t('empty')}
      disabled={disabled}
      q={q}
      onQ={setQ}
      focused={focused}
      onFocused={setFocused}
      pending={candidates.isPending}
      chips={value.map((code) => (
        <Chip
          key={code}
          citation={code}
          name={byCode.get(code)?.title ?? null}
          disabled={disabled}
          removeLabel={t('remove', { code })}
          onRemove={() => onChange(value.filter((c) => c !== code))}
        />
      ))}
    >
      {list.length === 0 ? (
        <p className="px-3 py-2 text-sm text-muted">{t('noResults')}</p>
      ) : (
        <ul>
          {list.map((c) => (
            <li key={c.code}>
              <button
                type="button"
                onClick={() => {
                  onChange([...value, c.code])
                  setQ('')
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2"
              >
                <span className="font-mono text-xs font-bold">{c.citation}</span>
                <span className="truncate">{c.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </PickerShell>
  )
}
