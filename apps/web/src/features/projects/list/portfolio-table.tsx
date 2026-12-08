import type { Schemas } from '@tig/api-client'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { HealthDot, PhaseTrack } from '../project-parts'
import { Counts, NAME_LINK, NextGate } from './row-cells'

const COLUMNS = [
  ['health', 'w-14 px-4'],
  ['name', 'px-3'],
  ['phase', 'w-36 px-3'],
  ['nextGate', 'w-32 px-3'],
  ['period', 'w-48 px-3'],
  ['counts', 'w-32 px-3'],
  ['lead', 'w-24 px-3'],
] as const

export function PortfolioTable({ items }: { items: Schemas['ProjectListItemDto'][] }) {
  const t = useTranslations('projects')
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-[13px]">
        <caption className="sr-only">{t('caption')}</caption>
        <thead className="border-b bg-surface text-left text-xs text-muted">
          <tr className="h-10">
            {COLUMNS.map(([key, width]) => (
              <th key={key} scope="col" className={cn(width, 'font-medium')}>
                {t(`col.${key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {items.map((p) => {
            const closed = p.status === 'closed'
            const signals = p.summary.health.signals.length
            return (
              <tr key={p.id} className="relative h-12 transition-colors hover:bg-surface">
                <td className="px-4">
                  <span className="flex items-center gap-1.5">
                    <HealthDot level={p.summary.health.level} closed={closed} />
                    {signals > 0 && !closed ? (
                      <span className="font-mono text-[11px] text-muted">{signals}</span>
                    ) : null}
                  </span>
                </td>
                <td className="max-w-0 px-3">
                  <Link href={routes.projects.detail(p.id)} className={cn(NAME_LINK, 'block truncate')}>
                    {p.name}
                  </Link>
                  <span className="block truncate font-mono text-[11px] text-muted">
                    {p.divisionName}
                    {p.client ? ` / ${p.client.name}` : ''} / {p.code}
                  </span>
                </td>
                <td className="px-3">
                  <PhaseTrack phase={p.phase} closed={closed} />
                </td>
                <td className="px-3">
                  <NextGate project={p} />
                </td>
                <td className="px-3">
                  <span className="font-mono text-xs tabular-nums">
                    {p.startsOn ?? '…'} – {p.endsOn ?? t('openEnded')}
                  </span>
                </td>
                <td className="px-3">
                  <Counts project={p} />
                </td>
                <td className="truncate px-3 text-xs">{p.leadArchitect?.name ?? '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
