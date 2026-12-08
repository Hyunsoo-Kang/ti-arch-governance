import 'server-only'
import type { DivisionOption } from '@/shared/review/scope-picker'
import { isScopeCode, SCOPE_CODES, type ScopeCode } from '@/shared/lib/divisions'
import { serverApi } from '@/shared/lib/api/server'
import { getMe, isAdmin } from '../me'
import { AREAS, type Area } from '@/shared/lib/areas'

export interface Writable {
  common: boolean
  divisions: ScopeCode[]
}

export async function principleOptions() {
  const [me, { data: divisions }] = await Promise.all([getMe(), (await serverApi()).GET('/api/v1/divisions')])
  const writable = new Map<Area, Writable>()
  if (isAdmin(me)) for (const area of AREAS) writable.set(area, { common: true, divisions: [...SCOPE_CODES] })
  else
    for (const role of me.roles) {
      if (role.role !== 'architect' || !role.architectArea || !role.division) continue
      const area = role.architectArea
      const entry = writable.get(area) ?? { common: false, divisions: [] }
      if (role.division.code === 'COMMON') entry.common = true
      else entry.divisions.push(role.division.code)
      writable.set(area, entry)
    }
  const options: DivisionOption[] = (divisions ?? []).flatMap((d) =>
    isScopeCode(d.code) ? [{ code: d.code, name: d.name }] : [],
  )
  return { me, writable, divisions: options }
}
