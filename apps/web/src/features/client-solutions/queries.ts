'use client'

import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'

export const solutionKeys = {
  all: (clientId: string) => ['client-solutions', clientId] as const,
  list: (clientId: string, includeRetired: boolean) =>
    ['client-solutions', clientId, { includeRetired }] as const,
  suggest: (clientId: string, technologyId: string) =>
    ['client-solutions', clientId, 'suggest', technologyId] as const,
}

export const solutionQueries = {
  list: (clientId: string, includeRetired: boolean) =>
    queryOptions({
      queryKey: solutionKeys.list(clientId, includeRetired),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/clients/{id}/solutions', {
            params: { path: { id: clientId }, query: { includeRetired } },
          }),
        ),
    }),
  suggest: (clientId: string, technologyId: string) =>
    queryOptions({
      queryKey: solutionKeys.suggest(clientId, technologyId),
      queryFn: () =>
        unwrap(
          api.GET('/api/v1/clients/{id}/solutions/suggest-systems', {
            params: { path: { id: clientId }, query: { technologyId } },
          }),
        ),
    }),
}
