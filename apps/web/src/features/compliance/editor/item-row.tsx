'use client'

import { AlertTriangle, Ban, Hourglass, Info, Link2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import type { Item } from './answer-rules'

function LevelBadge({ level }: { level: Item['level'] }) {
  const t = useTranslations('compliance.editor.level')
  if (!level) return null
  const Icon = level === 'prohibited' ? Ban : Hourglass
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black',
        level === 'prohibited' ? 'bg-st-rejected/12 text-st-rejected' : 'bg-st-needs/12 text-st-needs',
      )}
    >
      <Icon aria-hidden className="size-3" strokeWidth={2.5} />
      {t(level)}
    </span>
  )
}

export function ItemRow({
  item,
  tone,
  flagged = false,
  aside,
  children,
  className,
  exiting = false,
}: {
  item: Item
  tone?: string | undefined
  flagged?: boolean
  aside?: ReactNode
  children?: ReactNode
  className?: string
  /** 재계산으로 빠지는 중(보조 기술에서 숨김) */
  exiting?: boolean
}) {
  const t = useTranslations('compliance.editor.items')
  const baseline = item.kind === 'baseline'
  return (
    <li
      id={`item-${item.key}`}
      aria-labelledby={`item-${item.key}-q`}
      aria-hidden={exiting || undefined}
      inert={exiting || undefined}
      className={cn(
        'relative flex scroll-mt-40 flex-col gap-3 p-4 transition-colors duration-500',
        flagged
          ? 'bg-st-needs/6'
          : item.level === 'prohibited'
            ? 'bg-st-rejected/[0.03]'
            : item.level && 'bg-st-needs/[0.03]',
        className,
      )}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <span
          className={cn(
            'inline-flex h-7 min-w-11 shrink-0 items-center justify-center self-start rounded-full px-2 font-mono text-xs font-black transition-colors duration-300',
            tone ?? 'bg-surface-2 text-muted',
          )}
        >
          {item.key}
        </span>
        <div className="min-w-0 flex-1">
          {baseline && item.technology ? (
            <p className="mb-1 flex flex-wrap items-center gap-2">
              <span className="text-base font-black text-foreground">{item.technology.name}</span>
              <LevelBadge level={item.level} />
              {item.versionLabel ? (
                <span className="font-mono text-[11px] text-muted">{item.versionLabel}</span>
              ) : null}
            </p>
          ) : null}
          <p id={`item-${item.key}-q`} className="text-sm leading-relaxed font-bold text-foreground">
            {item.question}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {item.required ? (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-brand">
                {t('required')}
              </span>
            ) : null}
            {item.evidenceRequired ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-st-review/12 px-2 py-0.5 font-bold text-st-review">
                <Link2 aria-hidden className="size-3" />
                {t('evidenceRequired')}
              </span>
            ) : null}
            {item.area ? (
              <span className="rounded-full border px-2 py-0.5 font-bold text-muted">{item.area}</span>
            ) : null}
            {item.grounds.map((g) => (
              <span
                key={g.label}
                title={[g.title, g.retired ? t('retired') : null].filter(Boolean).join(' · ') || undefined}
                className={cn(
                  'rounded-full border px-2 py-0.5 font-mono font-bold text-muted',
                  g.retired && 'border-st-needs/50 text-st-needs line-through decoration-1',
                )}
              >
                {g.label}
                {g.retired ? <span className="sr-only"> ({t('retired')})</span> : null}
              </span>
            ))}
            {item.groundChanged ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-st-needs/12 px-2 py-0.5 font-bold text-st-needs">
                <AlertTriangle aria-hidden className="size-3" />
                {t('groundChanged')}
              </span>
            ) : null}
            {flagged ? (
              <span className="rounded-full bg-st-needs px-2 py-0.5 font-bold text-white">
                {t('flagged')}
              </span>
            ) : null}
          </div>
          {item.guide ? (
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
              <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {item.guide}
            </p>
          ) : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children ? <div className="flex flex-col gap-2 lg:pl-14">{children}</div> : null}
    </li>
  )
}
