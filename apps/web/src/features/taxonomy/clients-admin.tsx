'use client'

import { queryOptions } from '@tanstack/react-query'
import { Waypoints } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  type ClientDivisionOption,
  CreateClientDialog,
  EditClientDialog,
} from '@/shared/clients/client-dialogs'
import { clientKeys } from '@/shared/clients/queries'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { routes } from '@/shared/lib/routes'
import { CatalogTable } from './catalog/catalog-table'
import type { CatalogPageArgs } from './queries'

/** 고객사는 부문마다 몇 개뿐이라 전체를 받아 화면에서 거르고 나눈다 */
const clientPage = (args: CatalogPageArgs) =>
  queryOptions({
    queryKey: [...clientKeys.all(), 'admin', args.q, args.includeInactive, args.page, args.pageSize] as const,
    queryFn: async () => {
      const all = await unwrap(api.GET('/api/v1/clients', { params: { query: { includeInactive: true } } }))
      const q = args.q.toLowerCase()
      const matched = all
        .filter((c) => args.includeInactive || c.active)
        .filter((c) => !q || [c.name, ...c.aliases].some((n) => n.toLowerCase().includes(q)))
        .sort(
          (a, b) =>
            a.division.name.localeCompare(b.division.name, 'ko') || a.name.localeCompare(b.name, 'ko'),
        )
      const start = (args.page - 1) * args.pageSize
      return {
        total: matched.length,
        items: matched.slice(start, start + args.pageSize).map((c) => ({ ...c, mergedInto: null })),
      }
    },
  })

/** 분류 관리 › 고객사(053): 시스템·기술과 같은 표로 찾고, 만들고, 고치고, 사용 중지한다 */
export function ClientAdmin({ divisions }: { divisions: ClientDivisionOption[] }) {
  const t = useTranslations('taxonomy.client')
  const tc = useTranslations('clients')
  const owned = divisions.filter((d) => d.code !== 'COMMON')
  return (
    <CatalogTable
      ns="taxonomy.client"
      fitKey="clients"
      page={clientPage}
      invalidateKey={clientKeys.all()}
      detailHeader={t('columns.division')}
      detail={(client) =>
        `${client.division.name} · ${tc('counts', { projects: client.projectCount, systems: client.systemCount })}`
      }
      actionsClassName="w-56"
      create={() => <CreateClientDialog divisions={owned} />}
      actions={(client) => (
        <span className="inline-flex items-center gap-1">
          <Link
            href={routes.clients.solutions(client.id)}
            className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-bold text-link hover:bg-surface-2"
          >
            <Waypoints aria-hidden strokeWidth={1.75} className="size-4" />
            {tc('solutions')}
          </Link>
          <EditClientDialog client={client} />
        </span>
      )}
    />
  )
}
