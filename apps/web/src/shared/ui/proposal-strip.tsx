import type { Schemas } from '@tig/api-client'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'

type Chapter = Schemas['ProposalChapterDto']

const delay = (i: number): CSSProperties => ({ ['--d' as string]: `${80 + Math.min(i, 60) * 14}ms` })

/**
 * 제안서를 장표 묶음으로 그린다: 항목마다 종이 한 장, 쓴 것은 채우고 장표가 둘 이상이면 겹쳐 쌓는다.
 * 뜻은 옆 글자로도 전하므로 그림은 화면 읽기에서 뺀다
 */
export function ProposalStrip({ chapters, size = 'md' }: { chapters: Chapter[]; size?: 'sm' | 'md' }) {
  let order = 0
  return (
    <div
      aria-hidden
      className={cn('flex flex-wrap items-end', size === 'sm' ? 'gap-x-3 gap-y-2' : 'gap-x-5 gap-y-3')}
    >
      {chapters.map((chapter, c) => (
        <div key={chapter.id} title={chapter.title} className="flex flex-col gap-1.5">
          <span className="flex flex-wrap gap-1">
            {chapter.items.map((pages, i) => (
              <Sheet key={i} pages={pages} size={size} style={delay(order++)} />
            ))}
          </span>
          {size === 'md' ? (
            <span className="font-mono text-[10px] leading-none font-bold text-muted">{c + 1}</span>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export function Sheet({
  pages,
  size = 'md',
  style,
}: {
  pages: number
  size?: 'sm' | 'md'
  style?: CSSProperties
}) {
  const box = size === 'sm' ? 'h-3.5 w-2.5 rounded-[2px]' : 'h-6 w-[18px] rounded-[3px]'
  return (
    <span className="m-rise relative inline-block" style={style}>
      {pages > 1 ? <span className={cn('absolute top-[-2px] left-[2px] bg-primary/35', box)} /> : null}
      <span
        className={cn(
          'relative flex flex-col gap-[3px] overflow-hidden transition-colors duration-500',
          box,
          size === 'md' && 'px-[3px] pt-1',
          pages > 0 ? 'bg-primary' : 'bg-surface-2 ring-1 ring-muted/25 ring-inset',
        )}
      >
        {size === 'md' && pages > 0 ? (
          <>
            <span className="h-[2px] w-full rounded-full bg-white/90" />
            <span className="h-px w-3/4 bg-white/55" />
            <span className="h-px w-full bg-white/55" />
          </>
        ) : null}
      </span>
    </span>
  )
}

/** 항목 수와 그 가운데 내용을 쓴 수, 장표 합계 */
export function stripCounts(chapters: Chapter[]): { items: number; written: number; pages: number } {
  const all = chapters.flatMap((c) => c.items)
  return {
    items: all.length,
    written: all.filter((n) => n > 0).length,
    pages: all.reduce((a, b) => a + b, 0),
  }
}
