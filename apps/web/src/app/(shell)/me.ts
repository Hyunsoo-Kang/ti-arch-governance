import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { serverApi } from '@/shared/lib/api/server'

export const getMe = cache(async () => {
  const { data: me, response } = await (await serverApi()).GET('/api/v1/me')
  if (response.status === 401 || !me) redirect('/login')
  return me
})
