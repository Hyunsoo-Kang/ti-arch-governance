import 'server-only'
import { templateOptionsOf } from '@/features/compliance/campaigns/template-options'
import { serverApi } from '@/shared/lib/api/server'
import { getMe } from '../../me'

/** 회차 대상 부문: 관리자는 전부, 아키텍트는 자기 부문. 평가표는 회차를 관리할 수 있을 때만 */
export async function campaignOptions() {
  const me = await getMe()
  const canManage = me.permissions.includes('compliance.campaign.manage')
  const api = await serverApi()
  const [{ data: divisions }, { data: templates }] = await Promise.all([
    api.GET('/api/v1/divisions'),
    canManage ? api.GET('/api/v1/compliance/templates') : Promise.resolve({ data: [] }),
  ])
  const all = (divisions ?? []).map((d) => ({ code: d.code, name: d.name }))
  const admin = me.roles.some((r) => r.role === 'admin')
  const own = new Set(
    me.roles.flatMap((r) => (r.role === 'architect' && r.division ? [r.division.code as string] : [])),
  )
  return {
    me,
    canManage,
    isAdmin: admin,
    divisions: all,
    manageable: admin ? all : all.filter((d) => own.has(d.code)),
    templates: templateOptionsOf(templates ?? []),
  }
}
