'use client'

import { AlertTriangle, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useId, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { type Item, ItemRow } from './item-answers'

const EXIT_MS = 420

interface Presence {
  sig: string
  list: Item[]
  entering: ReadonlySet<string>
  exiting: { item: Item; index: number }[]
  /** 마지막 재계산에서 더하고 뺀 수(화면 읽기 프로그램 알림) */
  delta: { added: number; removed: number } | null
}

/**
 * 재계산 때 들어오고 나가는 항목을 잠깐 함께 그린다. 나가는 항목은 EXIT_MS 뒤에 사라진다.
 * 처음 그릴 때는 애니메이션이 없다.
 */
function usePresence(items: Item[]) {
  const sig = items.map((i) => i.key).join('|')
  const [state, setState] = useState<Presence>({
    sig,
    list: items,
    entering: new Set(),
    exiting: [],
    delta: null,
  })
  if (state.sig !== sig) {
    const keys = new Set(items.map((i) => i.key))
    const before = new Set(state.list.map((i) => i.key))
    const exiting = state.list
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => !keys.has(item.key))
    const entering = new Set(items.filter((i) => !before.has(i.key)).map((i) => i.key))
    setState({
      sig,
      list: items,
      entering,
      exiting,
      delta: { added: entering.size, removed: exiting.length },
    })
  }
  useEffect(() => {
    const id = window.setTimeout(
      () => setState((s) => (s.sig === sig ? { ...s, entering: new Set(), exiting: [] } : s)),
      EXIT_MS + 400,
    )
    return () => window.clearTimeout(id)
  }, [sig])

  const rows: { item: Item; phase: 'in' | 'steady' | 'out' }[] = items.map((item) => ({
    item,
    phase: state.entering.has(item.key) ? 'in' : 'steady',
  }))
  for (const { item, index } of state.exiting)
    rows.splice(Math.min(index, rows.length), 0, { item, phase: 'out' })
  return { rows, delta: state.delta }
}

/**
 * 기준선 대조 패널(T042, FR-020~FR-022): B-n 항목(금지·퇴출 예정 띠, 예외 후보 ADR 칩).
 * 사용 기술을 바꿔 서버가 다시 계산하면 항목이 미끄러져 들어오고 흐려지며 나간다.
 */
export function BaselineItemsPanel({
  items,
  technologyCount,
  flagged,
  toneOf,
  renderAside,
  renderAnswer,
}: {
  /** B-n 항목만 */
  items: Item[]
  technologyCount: number
  flagged: ReadonlySet<string>
  toneOf: (item: Item) => string | undefined
  renderAside: (item: Item) => ReactNode
  renderAnswer: (item: Item) => ReactNode
}) {
  const t = useTranslations('compliance.editor.baseline')
  const { rows, delta } = usePresence(items)
  const prohibited = items.filter((i) => i.level === 'prohibited').length
  const sunset = items.filter((i) => i.level === 'sunset').length

  return (
    <section aria-labelledby="cmp-baseline" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id="cmp-baseline" className="text-xl font-black tracking-tight text-brand">
            {t('title')}
            <span className="ml-2 font-mono text-xs font-bold text-muted">{items.length}</span>
          </h2>
          <p className="mt-1 text-xs text-muted">{t('lead')}</p>
        </div>
        {items.length > 0 ? (
          <p className="flex items-center gap-3 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-st-rejected">
              <Swatch className="text-st-rejected" />
              {t('prohibited', { count: prohibited })}
            </span>
            <span className="inline-flex items-center gap-1.5 text-st-needs">
              <Swatch className="text-st-needs" />
              {t('sunset', { count: sunset })}
            </span>
          </p>
        ) : null}
      </div>

      <p role="status" className="sr-only">
        {delta && (delta.added > 0 || delta.removed > 0) ? t('recalculated', delta) : ''}
      </p>

      {technologyCount === 0 ? (
        <p className="flex items-start gap-2 rounded-2xl border border-st-needs/40 bg-st-needs/5 p-4 text-sm text-st-needs">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t('noTechnologies')}
        </p>
      ) : rows.length === 0 ? (
        <p className="flex items-center gap-2 rounded-2xl border border-dashed p-4 text-sm text-muted">
          <ShieldCheck aria-hidden className="m-check-pop size-5 text-st-accepted" />
          {t('clean')}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <ol className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-background">
          {rows.map(({ item, phase }) =>
            phase === 'out' ? (
              <ItemRow
                key={item.key}
                item={item}
                tone={toneOf(item)}
                className="pointer-events-none bg-surface-2/50 opacity-0 transition-[opacity,transform] duration-[420ms] ease-in motion-reduce:hidden"
                exiting
              />
            ) : (
              <ItemRow
                key={item.key}
                item={item}
                tone={toneOf(item)}
                flagged={flagged.has(item.key)}
                className={cn(phase === 'in' && 'm-row-expand bg-primary/5')}
                aside={renderAside(item)}
              >
                {item.adrCandidate ? <AdrCandidateChip adr={item.adrCandidate} /> : null}
                {renderAnswer(item)}
              </ItemRow>
            ),
          )}
        </ol>
      ) : null}
    </section>
  )
}

/** 예외 후보 ADR 칩(FR-021): 그 기술을 예외 사유와 함께 채택한 승인 ADR */
export function AdrCandidateChip({ adr }: { adr: string }) {
  const t = useTranslations('compliance.editor.baseline')
  const code = adr.split('@')[0] ?? adr
  const v = adr.split('@v')[1]
  return (
    <Link
      href={`/adrs/${code}${v ? `?v=${v}` : ''}`}
      className="inline-flex w-fit items-center gap-1.5 rounded-full border border-st-needs/50 bg-st-needs/8 px-2.5 py-0.5 text-[11px] font-bold text-st-needs hover:bg-st-needs/15"
    >
      {t('adrCandidate')}
      <span className="font-mono">{adr}</span>
    </Link>
  )
}

function Swatch({ className }: { className?: string }) {
  const id = `swatch${useId().replace(/[^\w-]/g, '')}`
  return (
    <svg aria-hidden viewBox="0 0 12 12" className={cn('size-3', className)}>
      <defs>
        <pattern id={id} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.5" height="3" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="12" height="12" rx="3" fill={`url(#${id})`} stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}
