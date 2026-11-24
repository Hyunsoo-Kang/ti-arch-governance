import 'server-only'
import { createApiClient } from '@tig/api-client'
import { cookies, headers } from 'next/headers'

const apiOrigin = process.env['API_ORIGIN'] ?? 'http://localhost:4000'

export async function serverApi() {
  const cookieHeader = (await cookies()).toString()
  const incoming = await headers()
  const forwarded = incoming.get('x-forwarded-for')?.split(',')[0]?.trim()
  const client = createApiClient({
    baseUrl: apiOrigin,
    headers: {
      cookie: cookieHeader,
      ...(forwarded ? { 'x-client-ip': forwarded } : {}),
      'x-internal-proxy-secret': process.env['INTERNAL_PROXY_SECRET'] ?? '',
    },
    cache: 'no-store',
  })
  // 서버 오류(5xx)는 "데이터 없음"(404 화면)으로 오해되지 않게 던져서 오류 화면(error.tsx)으로 보낸다
  client.use({
    onResponse({ response }) {
      if (response.status >= 500) throw new Error(`API 서버 오류 ${response.status} ${response.url}`)
      return undefined
    },
  })
  return client
}
