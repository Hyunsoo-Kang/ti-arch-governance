'use client'

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { ApiError } from '../api/problem'

function redirectOnUnauthenticated(error: unknown): void {
  if (error instanceof ApiError && error.code === 'unauthenticated' && typeof window !== 'undefined') {
    const next = encodeURIComponent(window.location.pathname + window.location.search)
    window.dispatchEvent(new CustomEvent('tig:session-expired'))
    window.location.assign(`/login?next=${next}`)
  }
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: redirectOnUnauthenticated }),
        mutationCache: new MutationCache({ onError: redirectOnUnauthenticated }),
        defaultOptions: {
          queries: { retry: (count, error) => !(error instanceof ApiError) && count < 2, staleTime: 15_000 },
        },
      }),
  )
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
