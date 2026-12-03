'use client'

import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import type { UserFilter } from './user-filter'

export interface UserPageArgs {
  q: string
  filter: UserFilter
  page: number
  limit: number | null
}

export const userKeys = {
  page: ({ q, filter, page, limit }: UserPageArgs) => ['users', q, filter, page, limit] as const,
}

export const userQueries = {
  page: (args: UserPageArgs) =>
    queryOptions({
      queryKey: userKeys.page(args),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/users', {
            params: {
              query: {
                ...(args.q ? { q: args.q } : {}),
                ...(args.filter === 'unassigned' ? { unassigned: true } : {}),
                ...(args.filter === 'active' || args.filter === 'inactive' ? { status: args.filter } : {}),
                page: args.page,
                limit: args.limit ?? 10,
              },
            },
          }),
        ),
    }),
}
