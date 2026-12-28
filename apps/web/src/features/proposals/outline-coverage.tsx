'use client'

import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'
import {
  type OutlinePrinciple,
  type OutlineRow,
  plainName,
  shortLabel,
  unplaced as unplacedIn,
} from './outline-model'

const LINE = 'flex w-full items-center gap-2 rounded-lg bg-background px-2.5 py-2 text-left text-[13px]'

/** 원칙마다 점 하나. 목차에 들어가면 채워진다. 아래에 아직 안 들어간 원칙을 보인다 */
export function OutlineCoverage({
  rows,
  principles,
  onPlace,
}: {
  rows: OutlineRow[]
  principles: OutlinePrinciple[]
  /** 고르던 줄에 넣는다. 고른 줄이 없으면 null */
  onPlace: ((code: string) => void) | null
}) {
  const t = useTranslations('proposals.coverage')
  const missing = unplacedIn(rows, principles)
  const missingCodes = new Set(missing.map((p) => p.code))
  return (
    <section aria-labelledby="coverage-title" className="flex flex-col gap-4 rounded-2xl bg-surface p-5">
      <h2 id="coverage-title" className="text-sm font-black text-brand">
        {t('title')}
      </h2>
      {principles.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted">{t('none')}</p>
      ) : (
        <>
          <p className="flex items-baseline gap-1.5 text-sm text-muted">
            <span className="text-4xl leading-none font-black text-foreground">
              <RollingNumber value={principles.length - missing.length} />
            </span>
            {t('of', { n: principles.length })}
          </p>
          <div aria-hidden className="flex flex-wrap gap-1.5">
            {principles.map((p) => (
              <span
                key={p.code}
                title={p.name}
                className={cn(
                  'size-3 rounded-full transition-[background-color,scale] duration-500 motion-reduce:transition-none',
                  missingCodes.has(p.code) ? 'scale-75 bg-muted/30' : 'bg-primary',
                )}
              />
            ))}
          </div>
          {missing.length === 0 ? (
            <p className="text-xs text-muted">{t('complete')}</p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold text-foreground">{t('missing', { n: missing.length })}</p>
              <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto overscroll-contain">
                {missing.map((p) => {
                  const text = (
                    <>
                      <span className="shrink-0 font-mono text-[11px] text-muted">{shortLabel(p)}</span>
                      <span className="min-w-0 flex-1 truncate">{plainName(p)}</span>
                    </>
                  )
                  return (
                    <li key={p.code}>
                      {onPlace ? (
                        <button
                          type="button"
                          title={p.name}
                          onClick={() => onPlace(p.code)}
                          className={cn(
                            LINE,
                            'transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset',
                          )}
                        >
                          {text}
                          <Plus aria-hidden className="size-3.5 shrink-0" />
                          <span className="sr-only">{t('place')}</span>
                        </button>
                      ) : (
                        <div title={p.name} className={LINE}>
                          {text}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              <p className="text-[11px] leading-relaxed text-muted">
                {onPlace ? t('placeHint') : t('selectHint')}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
