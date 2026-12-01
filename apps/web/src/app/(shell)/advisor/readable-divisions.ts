import 'server-only'
import type { serverApi } from '@/shared/lib/api/server'
import { getMe } from '../me'

/** 권고 범위로 고를 수 있는 부문: 내가 읽을 수 있는 부문(관리자·감사자는 전부, 그 밖에는 역할 부문 + 전사 공통) */
export async function readableDivisions(api: Awaited<ReturnType<typeof serverApi>>) {
  const [me, { data }] = await Promise.all([getMe(), api.GET('/api/v1/divisions')])
  const all = (data ?? []).map((d) => ({ code: d.code, name: d.name }))
  if (me.roles.some((r) => r.role === 'admin' || r.role === 'auditor')) return all
  const own = new Set(['COMMON', ...me.roles.flatMap((r) => (r.division ? [r.division.code as string] : []))])
  return all.filter((d) => own.has(d.code))
}
