'use client'

import { useQuery } from '@tanstack/react-query'
import { ArrowUpCircle, ChevronLeft, Layers, Search, X } from 'lucide-react'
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
  /** 인용한 버전보다 새 승인 버전이 있으면 그 번호 */
  latestVersionNo?: number | null
}

export const groundLabel = (code: string, versionNo: number, itemNo?: number) =>
  `${code}@v${versionNo}${itemNo ? ` #${itemNo}` : ''}`

const TYPE_TONE: Record<string, string> = {
  PRN: 'bg-link/10 text-link',
  BSL: 'bg-st-accepted/12 text-st-accepted',
}

/**
 * 평가 항목 근거 선택기(T076): 승인된 원칙·기준선만(ADR 제외). 기준선은 항목 번호까지 고를 수 있다.
 * 리뷰 근거 선택기(005)와 같은 후보 API·모양을 쓰고, 새 버전이 있으면 한 번에 올린다.
 */
export function GroundPicker({
  value,
  disabled,
  max = 10,
  headingId,
  onChange,
}: {
  value: GroundPick[]
  disabled: boolean
  max?: number
  headingId: string
  onChange: (next: GroundPick[]) => void
}) {
  const t = useTranslations('compliance.admin.grounds')
  const [q, setQ] = useState('')
  const [focused, setFocused] = useState(false)
  const [baseline, setBaseline] = useState<{ code: string; versionNo: number; title: string } | null>(null)
  const term = q.trim()
  const candidates = useQuery({
    queryKey: ['cmp-ground-candidates', term],
    enabled: focused && !disabled && baseline === null,
    queryFn: () =>
      unwrap(api.GET('/api/v1/reviews/ground-candidates', { params: { query: term ? { q: term } : {} } })),
  })
  const items = useQuery({
    queryKey: ['cmp-baseline-items', baseline?.code, baseline?.versionNo],
    enabled: baseline !== null,
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/baselines/{code}/versions/{versionNo}', {
          params: { path: { code: baseline?.code ?? '', versionNo: baseline?.versionNo ?? 0 } },
        }),
      ),
  })
  const picked = new Set(value.map((g) => g.label))
  const list = (candidates.data ?? []).filter(
    (c) => c.type !== 'ADR' && (c.type === 'BSL' || !picked.has(groundLabel(c.code, c.versionNo))),
  )
  const add = (pick: GroundPick) => {
    if (!picked.has(pick.label)) onChange([...value, pick])
    setQ('')
    setBaseline(null)
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="text-xs font-black text-brand">
        {t('title')}
      </h3>
      <p className="-mt-1 text-xs text-muted">{t('hint')}</p>
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {value.map((g) => {
            const newer = g.latestVersionNo && g.latestVersionNo > g.versionNo ? g.latestVersionNo : null
            return (
              <li
                key={g.label}
                className={cn(
                  'inline-flex max-w-full items-center gap-1.5 rounded-full border bg-surface py-1 pr-1 pl-3 text-xs animate-in fade-in zoom-in-95',
                  (g.retired || newer) && 'border-st-needs/50',
                )}
              >
                <span className="font-mono font-bold whitespace-nowrap">{g.label}</span>
                {g.title ? <span className="max-w-48 truncate text-muted">{g.title}</span> : null}
                {g.retired ? <span className="font-bold text-st-needs">{t('retired')}</span> : null}
                {newer ? (
                  disabled ? (
                    <span className="font-bold text-st-needs">{t('newer', { n: newer })}</span>
                  ) : (
                    <button
                      type="button"
                      aria-label={t('bump', { label: g.label, n: newer })}
                      onClick={() =>
                        onChange(
                          value.map((x) =>
                            x.label === g.label
                              ? {
                                  ...x,
                                  versionNo: newer,
                                  label: groundLabel(x.code, newer, x.itemNo),
                                  latestVersionNo: newer,
                                  retired: false,
                                }
                              : x,
                          ),
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-st-needs/12 px-2 py-0.5 font-bold text-st-needs hover:bg-st-needs/20"
                    >
                      <ArrowUpCircle aria-hidden className="size-3.5" />
                      {t('newer', { n: newer })}
                    </button>
                  )
                ) : null}
                {disabled ? (
                  <span className="w-2" />
                ) : (
                  <button
                    type="button"
                    aria-label={t('remove', { label: g.label })}
                    onClick={() => onChange(value.filter((x) => x.label !== g.label))}
                    className="grid size-6 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                  >
                    <X aria-hidden className="size-3.5" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-xs text-muted">{t('empty')}</p>
      )}
      {disabled || value.length >= max ? null : (
        <div className="relative max-w-xl">
          <SpringyInput
            size="sm"
            label={t('search')}
            value={q}
            onFocus={() => setFocused(true)}
            onBlur={() =>
              window.setTimeout(() => {
                setFocused(false)
                setBaseline(null)
              }, 150)
            }
            onKeyDown={(event) => {
              if (event.key === 'Escape') setBaseline(null)
            }}
            onChange={(event) => setQ(event.target.value)}
            trailing={<Search aria-hidden className="size-4 text-muted" />}
          />
          {focused ? (
            <div
              onPointerDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border bg-background p-1 shadow-card animate-in fade-in slide-in-from-top-1"
            >
              {baseline ? (
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => setBaseline(null)}
                    className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-left text-xs font-bold text-muted hover:bg-surface-2"
                  >
                    <ChevronLeft aria-hidden className="size-4" />
                    <span className="font-mono">{groundLabel(baseline.code, baseline.versionNo)}</span>
                    <span className="truncate">{baseline.title}</span>
                  </button>
                  <ul aria-label={t('pickItem', { code: baseline.code })}>
                    <li>
                      <button
                        type="button"
                        onClick={() =>
                          add({
                            code: baseline.code,
                            versionNo: baseline.versionNo,
                            label: groundLabel(baseline.code, baseline.versionNo),
                            title: baseline.title,
                            retired: false,
                          })
                        }
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-bold text-brand hover:bg-surface-2"
                      >
                        <Layers aria-hidden className="size-4" />
                        {t('wholeBaseline')}
                      </button>
                    </li>
                    {items.isPending ? (
                      <li className="flex flex-col gap-1 p-1" aria-label={t('itemsLoading')}>
                        {[0, 1, 2].map((i) => (
                          <span key={i} className="flex h-9 items-center gap-2 px-2">
                            <Skeleton className="h-3 w-[28px]" />
                            <Skeleton className={i % 2 ? 'h-3 w-[120px]' : 'h-3 w-[160px]'} />
                          </span>
                        ))}
                      </li>
                    ) : (
                      (items.data?.items ?? []).map((item) => {
                        const label = groundLabel(baseline.code, baseline.versionNo, item.no)
                        return (
                          <li key={item.no}>
                            <button
                              type="button"
                              disabled={picked.has(label)}
                              onClick={() =>
                                add({
                                  code: baseline.code,
                                  versionNo: baseline.versionNo,
                                  itemNo: item.no,
                                  label,
                                  title: `${baseline.title} · ${item.technology.name}`,
                                  retired: false,
                                })
                              }
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface-2 disabled:opacity-40"
                            >
                              <span className="w-8 shrink-0 font-mono text-xs font-bold text-muted">
                                #{item.no}
                              </span>
                              <span className="min-w-0 flex-1 truncate font-bold">
                                {item.technology.name}
                              </span>
                              <span className="shrink-0 text-xs text-muted">{item.versionLabel}</span>
                            </button>
                          </li>
                        )
                      })
                    )}
                  </ul>
                </div>
              ) : candidates.isPending ? (
                <div className="flex flex-col gap-1 p-1">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex h-9 items-center gap-2 px-2">
                      <Skeleton className="h-3 w-[96px]" />
                      <Skeleton className={i % 2 ? 'h-3 w-[140px]' : 'h-3 w-[180px]'} />
                    </div>
                  ))}
                </div>
              ) : list.length === 0 ? (
                <p className="px-3 py-2 text-sm text-muted">{t('none')}</p>
              ) : (
                <ul>
                  {list.map((c) => (
                    <li key={c.code}>
                      <button
                        type="button"
                        onClick={() =>
                          c.type === 'BSL'
                            ? setBaseline({ code: c.code, versionNo: c.versionNo, title: c.title })
                            : add({
                                code: c.code,
                                versionNo: c.versionNo,
                                label: groundLabel(c.code, c.versionNo),
                                title: c.title,
                                retired: false,
                              })
                        }
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface-2"
                      >
                        <span
                          className={cn('rounded px-1.5 py-0.5 text-[11px] font-black', TYPE_TONE[c.type])}
                        >
                          {c.type}
                        </span>
                        <span className="font-mono text-xs font-bold whitespace-nowrap">
                          {groundLabel(c.code, c.versionNo)}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{c.title}</span>
                        {c.type === 'BSL' ? (
                          <Layers aria-hidden className="size-3.5 shrink-0 text-muted" />
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
