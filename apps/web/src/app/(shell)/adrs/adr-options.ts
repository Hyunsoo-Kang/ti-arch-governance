import 'server-only'
import { serverApi } from '@/shared/lib/api/server'
import { principleOptions, type Writable } from '../principles/principle-options'

export type DivisionCode = 'COMMON' | 'FIN' | 'AIR' | 'LOG' | 'MOB'

/**
 * ADR 화면 공통 선택지(004 FR-001, ADR-0021): 아키텍트는 영역별 쓸 수 있는 범위, 공통개발·수행팀은 제안할 수 있는 범위.
 * 시스템 등록에 쓰는 소속 부문은 두 범위를 합친 것이다.
 */
export async function adrOptions() {
  const [{ me, writable, divisions }, { data: terms }] = await Promise.all([
    principleOptions(),
    (await serverApi()).GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } }),
  ])
  const categories = (terms ?? []).map((term) => ({
    id: term.id,
    label: term.label,
    parentId: term.parentId,
    specTemplate: term.specTemplate,
  }))
  const proposer: Writable = { common: false, divisions: [] }
  for (const role of me.roles) {
    if (!role.division) continue
    if (role.role === 'common_dev') proposer.common = true
    if ((role.role === 'delivery' || role.role === 'common_dev') && role.division.code !== 'COMMON')
      proposer.divisions.push(role.division.code)
  }
  const canPropose = !me.permissions.includes('adr.create') && me.permissions.includes('adr.propose')
  const systemDivisions = new Set<DivisionCode>()
  for (const entry of [...writable.values(), ...(canPropose ? [proposer] : [])]) {
    if (entry.common) systemDivisions.add('COMMON')
    for (const d of entry.divisions) systemDivisions.add(d)
  }
  const names = new Map(divisions.map((d) => [d.code, d.name]))
  return {
    me,
    writable,
    proposer: canPropose ? proposer : null,
    divisions,
    categories,
    systemDivisions: [...systemDivisions].map((code) => ({
      code,
      name: code === 'COMMON' ? '전사 공통' : (names.get(code) ?? code),
    })),
  }
}
