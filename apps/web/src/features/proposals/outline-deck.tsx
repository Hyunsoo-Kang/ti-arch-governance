'use client'

import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Dialog } from 'radix-ui'
import { type KeyboardEvent, type ReactNode, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import type { Slide } from './outline-model'

const NAV =
  'grid size-11 shrink-0 place-items-center rounded-full border border-white/30 text-white transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none disabled:opacity-30'

/** 장표 넘겨 보기: 쓴 장표를 발표하듯 한 장씩 본다. ←·→로 넘긴다 */
export function OutlineDeck({ slides, children }: { slides: Slide[]; children: ReactNode }) {
  const t = useTranslations('proposals.deck')
  const [at, setAt] = useState(0)
  const index = Math.min(at, slides.length - 1)
  const slide = slides[index]
  const go = (next: number) => setAt(Math.max(0, Math.min(slides.length - 1, next)))
  const onKeyDown = (e: KeyboardEvent) => {
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: slides.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    go(next)
  }
  return (
    <Dialog.Root onOpenChange={(open) => open && setAt(0)}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          onKeyDown={onKeyDown}
          aria-describedby={undefined}
          className="m-wipe-down fixed inset-0 z-50 flex flex-col gap-4 bg-[#0b1020] p-4 text-white focus:outline-none sm:p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <Dialog.Title className="min-w-0 truncate text-sm font-bold text-white/85">
              {slide?.chapter}
            </Dialog.Title>
            <Dialog.Close className={NAV} aria-label={t('close')}>
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {slide ? (
              <article
                key={index}
                aria-live="polite"
                className="m-wipe-right relative flex max-h-full min-h-[60%] w-full max-w-5xl flex-col gap-5 overflow-y-auto rounded-lg bg-white px-7 py-8 text-[#111827] sm:px-14 sm:py-12 lg:aspect-video"
              >
                <p className="flex items-baseline gap-3 text-sm font-bold text-[#4b5563]">
                  <span className="font-mono text-[#1d4ed8]">{slide.number}</span>
                  <span className="min-w-0 break-keep">{slide.title}</span>
                </p>
                {slide.catchphrase ? (
                  <p className="text-2xl leading-snug font-black break-keep text-[#051469] sm:text-4xl">
                    {slide.catchphrase}
                  </p>
                ) : null}
                {slide.page.topic ? (
                  <p className="text-base font-bold sm:text-lg">{slide.page.topic}</p>
                ) : null}
                <ul className="flex flex-col gap-2.5 text-[15px] leading-relaxed sm:text-lg">
                  {slide.page.lines.map((line, i) => (
                    <li key={i} className="flex gap-3">
                      <span aria-hidden className="mt-[0.65em] size-1.5 shrink-0 rounded-full bg-[#1d4ed8]" />
                      <span className="min-w-0 break-keep">{line}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ) : null}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label={t('prev')}
              disabled={index <= 0}
              onClick={() => go(index - 1)}
              className={NAV}
            >
              <ArrowLeft aria-hidden className="size-5" />
            </button>
            <div aria-hidden className="flex h-1 min-w-0 flex-1 gap-px overflow-hidden rounded-full">
              {slides.map((s, i) => (
                <span
                  key={i}
                  className={cn(
                    'flex-1 transition-colors duration-300',
                    i <= index ? 'bg-cyan' : 'bg-white/20',
                    s.first && i > 0 && 'ml-1',
                  )}
                />
              ))}
            </div>
            <p className="shrink-0 font-mono text-sm tabular-nums">
              {index + 1} / {slides.length}
            </p>
            <button
              type="button"
              aria-label={t('next')}
              disabled={index >= slides.length - 1}
              onClick={() => go(index + 1)}
              className={NAV}
            >
              <ArrowRight aria-hidden className="size-5" />
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
