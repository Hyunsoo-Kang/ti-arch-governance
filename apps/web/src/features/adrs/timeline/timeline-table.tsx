import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { eventKey, KIND_TONE, type TimelineEvent } from './timeline-model'

export function TimelineTable({ events }: { events: TimelineEvent[] }) {
  const t = useTranslations('adrs.timeline')
  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <table className="w-full table-fixed text-[13px]">
        <caption className="sr-only">{t('title')}</caption>
        <thead className="border-b bg-surface text-left text-xs text-muted">
          <tr className="h-11">
            <th scope="col" className="w-40 px-4 font-medium">
              {t('col.at')}
            </th>
            <th scope="col" className="w-28 px-4 font-medium">
              {t('col.event')}
            </th>
            <th scope="col" className="px-4 font-medium">
              {t('col.adr')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {events.map((event) => (
            <tr key={eventKey(event)} className="h-12">
              <td className="px-4 font-mono text-xs text-muted tabular-nums">
                {formatKstDateTime(event.at)}
              </td>
              <td className={cn('px-4 text-xs font-bold', KIND_TONE[event.kind])}>
                {t(`kind.${event.kind}`)}
              </td>
              <td className="truncate px-4">
                <Link
                  href={routes.adrs.detail(event.code)}
                  className="font-mono text-xs font-bold text-link hover:underline"
                >
                  {event.code}
                </Link>{' '}
                {event.title}
                {event.by ? <span className="text-muted"> {t('by', { code: event.by })}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
