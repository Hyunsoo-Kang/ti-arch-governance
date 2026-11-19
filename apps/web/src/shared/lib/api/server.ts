import 'server-only'
import { createApiClient } from '@tig/api-client'
import { cookies, headers } from 'next/headers'

const apiOrigin = process.env['API_ORIGIN'] ?? 'http://localhost:4000'

export async function serverApi() {
  const cookieHeader = (await cookies()).toString()
  const incoming = await headers()
  const forwarded = incoming.get('x-forwarded-for')?.split(',')[0]?.trim()
  return createApiClient({
    baseUrl: `${apiOrigin}/api/v1`,
    headers: {
      cookie: cookieHeader,
      ...(forwarded ? { 'x-client-ip': forwarded } : {}),
      'x-internal-proxy-secret': process.env['INTERNAL_PROXY_SECRET'] ?? '',
    },
    cache: 'no-store',
  })
}
