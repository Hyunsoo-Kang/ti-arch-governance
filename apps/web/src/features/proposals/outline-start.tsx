'use client'

import { DEFAULT_OUTLINE, outlineNumbers } from '@tig/rules'
import { ListPlus, Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { RollingNumber } from '@/shared/ui/motion/rolling-number'

const NUMBERS = outlineNumbers(DEFAULT_OUTLINE)
const PAPER = 'rounded-md border bg-background shadow-card'
const lineDelay = (i: number): CSSProperties => ({ ['--d' as string]: `${260 + i * 45}ms` })

/** 072 제안서 첫 화면: 왼쪽에서 시작하고, 오른쪽 종이에 기본 목차가 한 줄씩 적힌다 */
export function OutlineStart({
  principles,
  running,
  aiButton,
  onDefault,
}: {
  principles: number
  running: boolean
  aiButton: ReactNode
  onDefault: () => void
}) {
  const t = useTranslations('proposals')
  return (
    <section
      aria-labelledby="outline-start-title"
      className="grid items-start gap-x-16 overflow-x-clip gap-y-12 px-4 pt-8 pb-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:px-8 lg:pt-12"
    >
      <div className="flex min-w-0 flex-col items-start gap-6 lg:pt-10">
        <h2
          id="outline-start-title"
          className="m-fade-up text-3xl leading-[1.25] font-black text-balance break-keep text-brand sm:text-[40px]"
        >
          {running ? t('ai.running') : t('begin.title')}
        </h2>
        <p className="m-fade-up max-w-lg text-[15px] leading-relaxed break-keep text-muted">
          {running ? t('ai.runningHint') : t('begin.lead')}
        </p>
        {running ? (
          <p role="status" className="flex items-center gap-2 text-sm font-bold text-link">
            <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
            {t('begin.reading')}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {aiButton}
            <Button type="button" variant="ghost" size="toolbar" onClick={onDefault}>
              <ListPlus aria-hidden className="size-4" />
              {t('startDefault')}
            </Button>
          </div>
        )}
        <div className="mt-4 w-full max-w-lg border-t pt-5">
          {principles > 0 ? (
            <p className="flex items-baseline gap-2.5">
              <span className="text-4xl leading-none font-black text-foreground">
                <RollingNumber value={principles} />
              </span>
              <span className="text-[13px] text-muted">{t('begin.principles')}</span>
            </p>
          ) : (
            <p className="text-[13px] leading-relaxed text-muted">{t('coverage.none')}</p>
          )}
        </div>
      </div>

      <div aria-hidden className="relative mx-auto w-full max-w-sm select-none lg:max-w-none">
        <div className={cn(PAPER, 'absolute inset-0 translate-x-3 rotate-[4deg]')} />
        <div className={cn(PAPER, 'absolute inset-0 -translate-x-1 rotate-[-2.5deg]')} />
        <div className={cn(PAPER, 'm-rise relative px-7 py-8 sm:px-10 sm:py-10')}>
          <p className="mb-5 text-xl font-black text-brand">{t('begin.paper')}</p>
          <ol className="flex flex-col">
            {DEFAULT_OUTLINE.map((row, i) => (
              <li
                key={NUMBERS[i]}
                style={lineDelay(i)}
                className={cn(
                  'm-fade-up flex items-baseline gap-3',
                  row.level === 1 ? 'mt-3 text-[13px] font-bold first:mt-0' : 'mt-1.5 text-xs text-muted',
                )}
              >
                <span className={cn('w-6 shrink-0 font-mono', row.level === 1 && 'text-primary')}>
                  {NUMBERS[i]}
                </span>
                <span className={cn('shrink-0', running && 'animate-pulse motion-reduce:animate-none')}>
                  {row.title}
                </span>
                <span className="min-w-4 flex-1 border-b border-dotted border-muted/50" />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
