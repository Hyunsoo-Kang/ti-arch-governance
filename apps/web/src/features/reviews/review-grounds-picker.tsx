'use client'

import { useQuery } from '@tanstack/react-query'
import { MonitorCog, Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { Skeleton } from '@/shared/ui/skeleton'

export interface GroundPick {
  code: string
  versionNo: number
  itemNo?: number
  label: string
  title: string | null
  retired: boolean
}

const TYPE_TONE: Record<string, string> = {
  PRN: 'bg-link/10 text-link',
  BSL: 'bg-st-accepted/12 text-st-accepted',
  ADR: 'bg-st-review/12 text-st-review',
}

/** 근거 선택기(005 FR-010): 승인된 원칙·기준선·ADR. 이 시스템을 다룬 ADR을 맨 위에 보여 준다 */
export function ReviewGroundsPicker({
  systemId,
  value,
  disabled,
  max = 30,
  headingId = 'review-grounds',
  hint,
  onChange,
}: {
  systemId?: string
  value: GroundPick[]
  disabled: boolean
  max?: number
  /** 한 화면에 여럿 둘 때 제목 id */
  headingId?: string
  /** 없으면 기본 안내(시스템 ADR 우선) */
  hint?: string | null
  onChange: (next: GroundPick[]) => void
}) {
  const t = useTranslations('reviews.editor')
  const [q, setQ] = useState('')
  const [focused, setFocused] = useState(false)
  const term = q.trim()
  const candidates = useQuery({
    queryKey: ['review-ground-candidates', systemId, term],
    enabled: focused && !disabled,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/reviews/ground-candidates', {
          params: { query: { ...(systemId ? { systemId } : {}), ...(term ? { q: term } : {}) } },
        }),
      ),
  })
  const picked = new Set(value.map((g) => g.code))
  const list = (candidates.data ?? []).filter((c) => !picked.has(c.code))

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-sm font-black text-brand">
        {t('grounds')}
      </h2>
      {hint === null ? null : <p className="-mt-1 text-xs text-muted">{hint ?? t('groundsHint')}</p>}
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((g) => (
            <li
              key={g.label}
              className={cn(
                'inline-flex max-w-full items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs',
                g.retired && 'border-st-needs/50',
              )}
            >
              <span className="font-mono font-bold whitespace-nowrap">{g.label}</span>
              {g.title ? <span className="max-w-56 truncate text-muted">{g.title}</span> : null}
              {g.retired ? <span className="font-bold text-st-needs">{t('retired')}</span> : null}
              {disabled ? (
                <span className="w-2" />
              ) : (
                <button
                  type="button"
                  aria-label={t('removeGround', { citation: g.label })}
                  onClick={() => onChange(value.filter((x) => x.label !== g.label))}
                  className="grid size-6 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted">{t('groundsEmpty')}</p>
      )}
      {disabled || value.length >= max ? null : (
        <div className="relative max-w-xl">
          <SpringyInput
            size="sm"
            label={t('groundsSearch')}
            value={q}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 150)}
            onChange={(event) => setQ(event.target.value)}
            trailing={<Search aria-hidden className="size-4 text-muted" />}
          />
          {focused ? (
            <div
              onPointerDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border bg-background p-1 shadow-card"
            >
              {candidates.isPending ? (
                <div className="flex flex-col gap-1 p-1">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex h-9 items-center gap-2 px-2">
                      <Skeleton className="h-3 w-[96px]" />
                      <Skeleton className={i % 2 ? 'h-3 w-[140px]' : 'h-3 w-[180px]'} />
                    </div>
                  ))}
                </div>
              ) : list.length === 0 ? (
                <p className="px-3 py-2 text-sm text-muted">{t('groundsNone')}</p>
              ) : (
                <ul>
                  {list.map((c) => {
                    const label = `${c.code}@v${c.versionNo}`
                    return (
                      <li key={c.code}>
                        <button
                          type="button"
                          onClick={() => {
                            onChange([
                              ...value,
                              { code: c.code, versionNo: c.versionNo, label, title: c.title, retired: false },
                            ])
                            setQ('')
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface-2"
                        >
                          <span
                            className={cn('rounded px-1.5 py-0.5 text-[11px] font-black', TYPE_TONE[c.type])}
                          >
                            {c.type}
                          </span>
                          <span className="font-mono text-xs font-bold whitespace-nowrap">{label}</span>
                          <span className="min-w-0 flex-1 truncate">{c.title}</span>
                          {c.forSystem ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-brand">
                              <MonitorCog aria-hidden className="size-3" />
                              {t('forSystem')}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
