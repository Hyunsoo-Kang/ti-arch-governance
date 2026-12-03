import type { Schemas } from '@tig/api-client'
import { AlertTriangle, BookOpenCheck, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { SectionHead, stagger } from '@/shared/ui/record'

export function Consequences({ version }: { version: Schemas['AdrVersionDto'] }) {
  const t = useTranslations('adrs')
  const groups = [
    {
      key: 'positive',
      icon: ThumbsUp,
      tone: 'text-st-accepted',
      dot: 'bg-st-accepted',
      lines: version.consequences.positive,
    },
    {
      key: 'negative',
      icon: ThumbsDown,
      tone: 'text-st-rejected',
      dot: 'bg-st-rejected',
      lines: version.consequences.negative,
    },
    {
      key: 'risks',
      icon: AlertTriangle,
      tone: 'text-st-needs',
      dot: 'bg-st-needs',
      lines: version.consequences.risks,
    },
  ] as const
  const total = groups.reduce((n, g) => n + g.lines.length, 0)
  if (total === 0) return null
  return (
    <section
      aria-labelledby="consequences-title"
      className="m-fade-up flex flex-col gap-3"
      style={stagger(5)}
    >
      <SectionHead id="consequences-title" icon={BookOpenCheck} title={t('detail.consequences')} />
      <div className="grid rounded-2xl bg-surface md:grid-cols-3 md:divide-x md:divide-border/70">
        {groups.map((g, gi) => {
          const Icon = g.icon
          return (
            <div
              key={g.key}
              className={cn(
                'flex min-w-0 flex-col gap-2 p-4',
                gi > 0 && 'border-t border-border/70 md:border-t-0',
              )}
            >
              <h3 className={cn('flex items-center gap-2 text-sm font-black', g.tone)}>
                <Icon aria-hidden className="size-4" />
                {t(`editor.consequences.${g.key}`)}
                <span className="ml-auto font-mono text-xs font-bold text-muted tabular-nums">
                  {g.lines.length}
                </span>
              </h3>
              {g.lines.length === 0 ? (
                <p aria-hidden className="hidden text-sm text-muted md:block">
                  —
                </p>
              ) : (
                <ul className="flex flex-col gap-1.5 text-sm">
                  {g.lines.map((line, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden className={cn('mt-[7px] size-1.5 shrink-0 rounded-full', g.dot)} />
                      <span className="min-w-0 break-keep">{line}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
