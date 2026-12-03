import type { Schemas } from '@tig/api-client'
import { Activity } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { SectionHead, stagger } from '@/shared/ui/record'
import { ACTIVITY_DOT } from '../project-tones'
import { EMPTY_BOX } from './detail-styles'
import { EmptyState } from '@/shared/ui/empty-state'

type Entry = Schemas['ActivityDto']

export function ActivitySection({ activity }: { activity: Entry[] }) {
  const t = useTranslations('projects.detail')
  return (
    <section aria-labelledby="activity-title" className="m-fade-up flex flex-col gap-3" style={stagger(6)}>
      <SectionHead id="activity-title" icon={Activity} title={t('activity')} />
      {activity.length === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('noActivity')} />
      ) : (
        <ol className="relative flex flex-col">
          {activity.map((e, i) => (
            <ActivityEntry
              key={`${e.kind}-${e.code ?? e.href}-${e.at}`}
              entry={e}
              last={i === activity.length - 1}
            />
          ))}
        </ol>
      )}
    </section>
  )
}

function ActivityEntry({ entry: e, last }: { entry: Entry; last: boolean }) {
  const t = useTranslations('projects.detail')
  return (
    <li className="relative flex gap-3 pb-3 last:pb-0">
      {!last ? <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-px bg-border" /> : null}
      <span
        aria-hidden
        className={cn(
          'relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-background',
          ACTIVITY_DOT[e.kind],
        )}
      />
      <div className="flex min-w-0 flex-1 items-baseline gap-x-2 text-sm">
        <span className="shrink-0 text-xs font-bold text-muted">{t(`activityKind.${e.kind}`)}</span>
        {e.code && e.href ? (
          <Link href={e.href} className="shrink-0 font-mono text-xs font-bold text-link hover:underline">
            {e.code}
          </Link>
        ) : null}
        {!e.code && e.href ? (
          <Link href={e.href} className="min-w-0 flex-1 truncate text-foreground hover:text-primary">
            {e.title}
          </Link>
        ) : (
          <span className="min-w-0 flex-1 truncate text-foreground">{e.title}</span>
        )}
        <span className="shrink-0 font-mono text-xs text-muted">{formatKstDate(e.at)}</span>
      </div>
    </li>
  )
}
