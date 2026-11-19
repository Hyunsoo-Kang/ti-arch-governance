'use client'

import { createApiClient } from '@tig/api-client'

export const PASSIVE_HEADERS = { 'x-passive': '1' } as const

export const api = createApiClient({ baseUrl: '/api/v1', credentials: 'same-origin' })
