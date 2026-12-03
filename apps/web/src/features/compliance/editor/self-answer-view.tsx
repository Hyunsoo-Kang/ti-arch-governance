'use client'

import { Link2, Minus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { CitationChips } from '../citation-chips'
import type { Item } from './answer-rules'
import { SELF_TONE } from './answer-tones'

export function SelfAnswerView({ self }: { self: Item['self'] }) {
  const t = useTranslations('compliance.editor')
  const answer = self.answer
  const tone = answer ? SELF_TONE[answer] : null
  const Icon = tone?.icon ?? Minus
  return (
    <div className="flex flex-col gap-2">
      <span
        className={cn(
          'inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black',
          tone ? tone.soft : 'bg-surface-2 text-muted',
        )}
      >
        <Icon aria-hidden className="size-3.5" strokeWidth={3} />
        {answer ? t(`answer.${answer}`) : t('answer.none')}
      </span>
      {self.note ? (
        <p className="text-[13px] leading-relaxed whitespace-pre-wrap text-foreground">{self.note}</p>
      ) : null}
      {self.links.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {self.links.map((link) => (
            <li key={link.url} className="flex min-w-0 items-center gap-1.5 text-xs">
              <Link2 aria-hidden className="size-3.5 shrink-0 text-muted" />
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer noopener"
                className="truncate font-bold text-primary underline-offset-2 hover:underline"
              >
                {link.name}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {self.citations.length > 0 ? <CitationChips citations={self.citations} /> : null}
    </div>
  )
}
