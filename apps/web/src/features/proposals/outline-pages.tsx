'use client'

import { outlinePageMark } from '@tig/rules'
import { type OutlineContent, newPage } from './outline-model'

/** 항목의 장표를 슬라이드처럼 읽는다. 둘 이상이면 제목 뒤에 (1/2)가 붙는다 */
export function OutlinePages({ title, content }: { title: string; content: OutlineContent }) {
  const pages = content.pages.length > 0 ? content.pages : [newPage()]
  return (
    <div className="m-fade-up grid gap-3 xl:grid-cols-2">
      {pages.map((page, i) => (
        <article
          key={i}
          className="flex min-w-0 flex-col gap-2.5 rounded-lg border bg-background px-6 py-5 shadow-card"
        >
          <p className="text-[11px] font-bold text-muted">
            {title}
            <span className="tabular-nums">{outlinePageMark(i, pages.length)}</span>
          </p>
          {content.catchphrase ? (
            <p className="text-lg leading-snug font-black break-keep text-brand">{content.catchphrase}</p>
          ) : null}
          {page.topic ? <p className="text-[13px] font-bold text-foreground">{page.topic}</p> : null}
          {page.lines.length > 0 ? (
            <ul className="flex list-disc flex-col gap-1 pl-4 text-[13px] leading-relaxed text-foreground marker:text-primary">
              {page.lines.map((line, n) => (
                <li key={n}>{line}</li>
              ))}
            </ul>
          ) : null}
        </article>
      ))}
    </div>
  )
}
