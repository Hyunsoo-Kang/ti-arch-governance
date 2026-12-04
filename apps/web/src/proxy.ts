import { type NextRequest, NextResponse } from 'next/server'
import { routes } from '@/shared/lib/routes'

const SESSION_COOKIE = 'tig_session'
const PUBLIC_PAGES = [routes.login(), routes.signup(), '/templates/adr-import-v1.xlsx']

function clientIp(request: NextRequest): string | null {
  return (
    request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
  )
}

function proxyApi(request: NextRequest): NextResponse {
  const apiOrigin = process.env['API_ORIGIN'] ?? 'http://localhost:4000'
  const target = new URL(request.nextUrl.pathname + request.nextUrl.search, apiOrigin)
  const headers = new Headers(request.headers)
  headers.delete('x-client-ip')
  headers.set('x-internal-proxy-secret', process.env['INTERNAL_PROXY_SECRET'] ?? '')
  const ip = clientIp(request)
  if (ip) headers.set('x-client-ip', ip)
  return NextResponse.rewrite(target, { request: { headers } })
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl
  if (pathname.startsWith('/api/')) return proxyApi(request)
  if (PUBLIC_PAGES.some((page) => pathname === page)) return NextResponse.next()
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next()
  const login = new URL(routes.login(), request.url)
  login.searchParams.set('next', pathname + search)
  return NextResponse.redirect(login)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|woff2?)$).*)'],
}
