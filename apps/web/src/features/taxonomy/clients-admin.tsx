'use client'

import { useQuery } from '@tanstack/react-query'
import { Building2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import { EmptyState } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'
import { LoadingStatus, Skeleton } from '@/shared/ui/skeleton'
import {
  type ClientDivisionOption,
  CreateClientDialog,
  EditClientDialog,
} from '@/shared/clients/client-dialogs'
import { type Client, clientQueries } from '@/shared/clients/queries'

const stagger = (i: number) => ({ '--d': `${Math.min(i, 10) * 40}ms` }) as CSSProperties

/** 분류 관리 › 고객사(053): 부문별로 묶어 보여 주고, 만들고 고치고 사용 중지한다 */
export function ClientAdmin({ divisions }: { divisions: ClientDivisionOption[] }) {
  const t = useTranslations('clients')
  const clients = useQuery(clientQueries.list(undefined, true))
  const groups = divisions
    .filter((d) => d.code !== 'COMMON')
    .map((d) => ({ division: d, items: (clients.data ?? []).filter((c) => c.division.code === d.code) }))
    .filter((g) => g.items.length > 0)

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{t('lead')}</p>
        <CreateClientDialog divisions={divisions.filter((d) => d.code !== 'COMMON')} />
      </div>
      {clients.isError ? (
        <QueryError query={clients} />
      ) : !clients.data ? (
        <div className="grid gap-2">
          <LoadingStatus />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState compact title={t('empty')} hint={t('emptyHint')} />
      ) : (
        groups.map((group) => (
          <section key={group.division.code} aria-label={group.division.name} className="grid gap-2">
            <h3 className="flex items-center gap-2 text-sm font-black text-brand">
              {group.division.name}
              <span className="text-xs font-bold text-muted tabular-nums">{group.items.length}</span>
            </h3>
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {group.items.map((client, i) => (
                <ClientCard key={client.id} client={client} index={i} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}

function ClientCard({ client, index }: { client: Client; index: number }) {
  const t = useTranslations('clients')
  return (
    <li
      style={stagger(index)}
      className={cn(
        'm-rise flex items-start gap-3 rounded-xl border bg-background p-3.5 transition-shadow hover:shadow-card',
        !client.active && 'opacity-60',
      )}
    >
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"
      >
        <Building2 className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-bold break-keep">
          {client.name}
          {client.active ? null : (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
              {t('inactive')}
            </span>
          )}
        </p>
        {client.aliases.length > 0 ? (
          <p className="truncate text-xs text-muted">{client.aliases.join(' · ')}</p>
        ) : null}
        <p className="mt-1 text-xs text-muted tabular-nums">
          {t('counts', { projects: client.projectCount, systems: client.systemCount })}
        </p>
      </div>
      <EditClientDialog client={client} />
    </li>
  )
}
