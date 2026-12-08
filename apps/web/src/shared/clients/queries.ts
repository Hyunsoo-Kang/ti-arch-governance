'use client'

import { queryOptions } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

type DivisionCode = Schemas['DivisionCode']
export type Client = Schemas['ClientDto']

export const clientKeys = {
  all: () => ['clients'] as const,
  list: (division: DivisionCode | undefined, includeInactive: boolean) =>
    [...clientKeys.all(), division ?? 'all', includeInactive] as const,
}

export const clientQueries = {
  list: (division?: DivisionCode, includeInactive = false) =>
    queryOptions({
      queryKey: clientKeys.list(division, includeInactive),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/clients', {
            params: { query: { ...(division ? { division } : {}), includeInactive } },
          }),
        ),
    }),
}
