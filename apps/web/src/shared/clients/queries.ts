'use client'

import { queryOptions, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Schemas } from '@tig/api-client'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { clientNamesOf } from '@/shared/lib/divisions'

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

/** 범위 라벨용: 부문 이름표에 볼 수 있는 고객사 이름(사용 중지 포함)을 더한다(053) */
export function useScopeNames(divisionNames: Record<string, string>): Record<string, string> {
  const clients = useQuery(clientQueries.list(undefined, true))
  return useMemo(() => ({ ...divisionNames, ...clientNamesOf(clients.data) }), [divisionNames, clients.data])
}
