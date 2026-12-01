import { describe, expect, it } from 'vitest'
import { byScope, scopeRank } from './scope.js'

const target = { projectId: 'p1', projectSystemIds: ['s1'], divisionCode: 'FIN' }
const item = (projectId: string | null, systemIds: string[], divisionCodes: string[]) => ({
  projectId,
  systemIds,
  divisionCodes,
})

describe('근거 우선순위 (FR-032)', () => {
  it('같은 프로젝트 → 관련 시스템 → 같은 부문 → 나머지', () => {
    expect(scopeRank(item('p1', [], ['AIR']), target)).toBe(0)
    expect(scopeRank(item(null, ['s1'], ['AIR']), target)).toBe(1)
    expect(scopeRank(item('p2', [], ['FIN']), target)).toBe(2)
    expect(scopeRank(item(null, [], ['COMMON']), target)).toBe(3)
  })
  it('같은 순위 안에서는 원래 순서를 지킨다', () => {
    const items = [
      { ...item(null, [], ['COMMON']), id: 'c' },
      { ...item('p2', [], ['FIN']), id: 'f1' },
      { ...item('p1', [], ['FIN']), id: 'p' },
      { ...item(null, [], ['FIN']), id: 'f2' },
    ]
    expect(byScope(items, target).map((i) => i.id)).toEqual(['p', 'f1', 'f2', 'c'])
  })
  it('프로젝트가 없으면 부문으로만 가른다', () => {
    expect(
      scopeRank(item('p1', [], ['FIN']), { projectId: null, projectSystemIds: [], divisionCode: 'FIN' }),
    ).toBe(2)
  })
})
