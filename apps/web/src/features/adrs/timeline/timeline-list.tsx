import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { formatKstTime, formatRelative } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { eventKey, KIND_TONE, type TimelineEvent } from './timeline-model'

export function TimelineList({ byDate }: { byDate: Map<string, TimelineEvent[]> }) {
  const t = useTranslations('adrs.timeline')
  const tTime = useTranslations('common.time')
  return (
    <ol>
      {[...byDate].map(([day, items]) => {
        const [year, month, date] = day.split('-')
        return (
          <li
            key={day}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-8 border-b py-6 last:border-b-0"
          >
            <div className="text-right">
              <p className="text-3xl leading-none font-black text-brand tabular-nums">{date}</p>
              <p className="mt-1.5 font-mono text-xs font-bold text-muted">
                {year}.{month}
              </p>
              <p className="mt-1 text-[11px] text-muted">{formatRelative(items[0]?.at ?? day, tTime)}</p>
            </div>
            <ol className="-my-2 flex flex-col">
              {items.map((event) => (
                <li
                  key={eventKey(event)}
                  className="-mx-3 grid grid-cols-[3rem_minmax(0,1fr)_auto] items-baseline gap-x-4 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface"
                >
                  <time dateTime={event.at} className="font-mono text-xs text-muted tabular-nums">
                    {formatKstTime(event.at)}
                  </time>
                  <div className="min-w-0">
                    <p className="flex min-w-0 items-baseline gap-2.5">
                      <span className={cn('shrink-0 text-xs font-bold', KIND_TONE[event.kind])}>
                        {t(`kind.${event.kind}`)}
                      </span>
                      <Link
                        href={routes.adrs.detail(event.code, event.versionNo || null)}
                        className="truncate font-bold text-foreground underline-offset-4 hover:text-link hover:underline"
                      >
                        {event.title}
                      </Link>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-muted">
                      {event.code}
                      {event.versionNo ? `@v${event.versionNo}` : ''}
                    </p>
                  </div>
                  {event.by ? (
                    <Link
                      href={routes.adrs.detail(event.by)}
                      className="inline-flex items-center gap-1 font-mono text-xs font-bold text-link underline-offset-4 hover:underline"
                    >
                      <ArrowRight aria-hidden className="size-3.5" />
                      {event.by}
                    </Link>
                  ) : event.versionNo && event.versionNo > 1 ? (
                    <span className="text-xs text-muted">
                      {t('revision', { versionNo: event.versionNo })}
                    </span>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ol>
          </li>
        )
      })}
    </ol>
  )
}
