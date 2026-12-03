import 'server-only'
import type { DivisionOption, ScopeCode } from '@/features/principles/principle-editor'
import { serverApi } from '@/shared/lib/api/server'
import { getMe } from '../me'
import type { Area } from '@/shared/lib/areas'

export interface Writable {
  common: boolean
  divisions: ScopeCode[]
}

export async function principleOptions() {
  const [me, { data: divisions }] = await Promise.all([getMe(), (await serverApi()).GET('/api/v1/divisions')])
  const writable = new Map<Area, Writable>()
  for (const role of me.roles) {
    if (role.role !== 'architect' || !role.architectArea || !role.division) continue
    const area = role.architectArea
    const entry = writable.get(area) ?? { common: false, divisions: [] }
    if (role.division.code === 'COMMON') entry.common = true
    else entry.divisions.push(role.division.code)
    writable.set(area, entry)
  }
  const options: DivisionOption[] = (divisions ?? [])
    .filter((d) => d.code !== 'COMMON')
    .map((d) => ({ code: d.code as ScopeCode, name: d.name }))
  return { me, writable, divisions: options }
}
