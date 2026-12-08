import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'

export const getMe = cache(async () => {
  const { data: me, response } = await (await serverApi()).GET('/api/v1/me')
  if (response.status === 401 || !me) redirect(routes.login())
  return me
})

type Me = Awaited<ReturnType<typeof getMe>>

/** 관리자는 모든 기능을 쓴다 — 서버는 관리자를 모든 부문·영역 아키텍트로 센다(withAdminReach) */
export const isAdmin = (me: Me): boolean => me.roles.some((r) => r.role === 'admin')
