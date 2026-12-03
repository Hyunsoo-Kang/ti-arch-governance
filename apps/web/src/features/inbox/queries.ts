'use client'

import { queryOptions } from '@tanstack/react-query'
import { api, PASSIVE_HEADERS } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

const LIMIT = 20

export const inboxKeys = {
  notifications: () => ['notifications'] as const,
}

export const inboxQueries = {
  notifications: () =>
    queryOptions({
      queryKey: inboxKeys.notifications(),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/inbox/notifications', {
            params: { query: { limit: LIMIT } },
            headers: PASSIVE_HEADERS,
          }),
        ),
    }),
}
