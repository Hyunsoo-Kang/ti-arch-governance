'use client'

import type { OutlineChapter } from '@tig/rules'
import { useTranslations } from 'next-intl'
import { Sheet } from '@/shared/ui/proposal-strip'

export const chapterAnchor = (id: string) => `chapter-${id}`

/** 제안서 한눈에: 장마다 장표 묶음과 쓴 수. 누르면 그 장으로 간다 */
export function ChapterMap({ chapters }: { chapters: OutlineChapter[] }) {
  const t = useTranslations('proposals')
  let order = 0
  return (
    <nav
      aria-label={t('chapterMap')}
      className="flex snap-x items-end gap-8 overflow-x-auto pb-2 lg:grid lg:grid-flow-col lg:auto-cols-fr lg:gap-6"
    >
      {chapters.map((chapter, c) => (
        <a
          key={chapter.id}
          href={`#${chapterAnchor(chapter.id)}`}
          onClick={(e) => {
            e.preventDefault()
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            document
              .getElementById(chapterAnchor(chapter.id))
              ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
          }}
          className="group flex w-40 shrink-0 snap-start flex-col gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none lg:w-auto"
        >
          <span aria-hidden className="flex min-h-[26px] flex-wrap content-end gap-1 pt-0.5">
            {chapter.items.map((pages, i) => (
              <Sheet
                key={i}
                pages={pages}
                style={{ ['--d' as string]: `${80 + Math.min(order++, 60) * 14}ms` }}
              />
            ))}
          </span>
          <span className="flex items-baseline gap-2 border-t pt-2">
            <span className="font-mono text-sm font-black text-primary">{c + 1}</span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-bold group-hover:underline">
              {chapter.title || t('untitled')}
            </span>
            <span className="shrink-0 text-xs text-muted tabular-nums">
              {chapter.items.filter((n) => n > 0).length}/{chapter.items.length}
            </span>
          </span>
        </a>
      ))}
    </nav>
  )
}
