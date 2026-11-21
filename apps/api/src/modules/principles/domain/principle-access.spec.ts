import { describe, expect, it } from 'vitest'
import type { Assignment, Subject } from '../../../shared/authz/index.js'
import { areasOf, canEditPrinciple, forbiddenScopeChanges, writableScopes } from './principle-access.js'

const subject = (assignments: Assignment[]): Subject => ({ userId: 'me', active: true, assignments })
const architect = (divisionCode: Assignment['divisionCode'], architectArea: Assignment['architectArea']) =>
  ({ role: 'architect', divisionCode, architectArea }) as Assignment

describe('원칙 쓰기 권한 (FR-001·FR-001a·FR-003a)', () => {
  const finTa = subject([architect('FIN', 'TA')])

  it('같은 영역이고 범위 부문 하나 이상에서 아키텍트면 편집한다', () => {
    expect(canEditPrinciple(finTa, 'TA', ['FIN', 'AIR'])).toBe(true)
    expect(canEditPrinciple(finTa, 'AA', ['FIN'])).toBe(false)
    expect(canEditPrinciple(finTa, 'TA', ['AIR'])).toBe(false)
    expect(canEditPrinciple(finTa, 'TA', ['COMMON'])).toBe(false)
    expect(canEditPrinciple(subject([architect('COMMON', 'TA')]), 'TA', ['COMMON'])).toBe(true)
  })

  it('아키텍트가 아니면 영역과 무관하게 못 쓴다', () => {
    const others: Assignment[] = [
      { role: 'common_dev', divisionCode: 'FIN', architectArea: null },
      { role: 'delivery', divisionCode: 'FIN', architectArea: null },
      { role: 'sales', divisionCode: 'FIN', architectArea: null },
      { role: 'admin', divisionCode: null, architectArea: null },
    ]
    for (const a of others) expect(canEditPrinciple(subject([a]), 'TA', ['FIN'])).toBe(false)
    expect(areasOf(subject(others))).toEqual([])
  })

  it('넣고 뺄 수 있는 부문은 본인이 그 영역 아키텍트인 부문뿐이다', () => {
    const s = subject([architect('FIN', 'TA'), architect('AIR', 'DA')])
    expect(areasOf(s)).toEqual(['TA', 'DA'])
    expect(writableScopes(s, 'TA')).toEqual({ common: false, divisions: ['FIN'] })
    expect(forbiddenScopeChanges(s, 'TA', ['FIN'], ['FIN', 'AIR'])).toEqual(['AIR'])
    expect(forbiddenScopeChanges(s, 'TA', ['FIN', 'LOG'], ['FIN'])).toEqual(['LOG'])
    expect(forbiddenScopeChanges(s, 'TA', ['FIN'], ['COMMON'])).toEqual(['COMMON'])
    expect(forbiddenScopeChanges(s, 'TA', ['FIN'], ['FIN'])).toEqual([])
  })
})
