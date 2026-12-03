'use client'

import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { actionPrefix, type Kind, type Period } from './audit-period'

export interface AuditPageArgs {
  period: Period
  start: string | undefined
  kind: Kind
  actor: string
  page: number
  limit: number | null
}

export const auditKeys = {
  page: ({ period, kind, actor, page, limit }: AuditPageArgs) =>
    ['audit', period, kind, actor, page, limit] as const,
}

export const auditQueries = {
  page: (args: AuditPageArgs) =>
    queryOptions({
      queryKey: auditKeys.page(args),
      queryFn: () => {
        const prefix = actionPrefix(args.kind)
        return unwrap(
          api.GET('/api/v1/audit', {
            params: {
              query: {
                ...(args.start ? { from: args.start } : {}),
                ...(prefix ? { actionPrefix: prefix } : {}),
                ...(args.actor ? { actor: args.actor } : {}),
                page: args.page,
                limit: args.limit ?? 10,
              },
            },
          }),
        )
      },
    }),
}
