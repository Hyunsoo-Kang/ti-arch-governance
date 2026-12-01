import type { ProjectDivisionOption } from '@/features/projects/project-form'
import type { getMe } from '../me'

type Me = Awaited<ReturnType<typeof getMe>>

/** 프로젝트를 관리할 수 있는 부문(관리자는 전부, 아키텍트는 자기 부문, research R9) */
export function manageableDivisions(me: Me, all: { code: string; name: string }[]): ProjectDivisionOption[] {
  if (!me.permissions.includes('project.manage')) return []
  const admin = me.roles.some((r) => r.role === 'admin')
  const own = new Set(
    me.roles.flatMap((r) => (r.role === 'architect' && r.division ? [r.division.code as string] : [])),
  )
  return (admin ? all : all.filter((d) => own.has(d.code))) as ProjectDivisionOption[]
}
