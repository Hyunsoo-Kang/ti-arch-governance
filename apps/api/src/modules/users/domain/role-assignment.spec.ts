import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ensureAdminRemains } from './last-admin.js'
import { ensureNotDuplicate, normalizeGrant } from './role-assignment.js'

const codeOf = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    return error instanceof DomainError ? error.code : 'other'
  }
  return null
}

describe('역할 부여 규칙', () => {
  it('아키텍트는 영역이 필수다', () => {
    expect(codeOf(() => normalizeGrant({ role: 'architect', divisionCode: 'FIN' }))).toBe('validation')
    expect(normalizeGrant({ role: 'architect', architectArea: 'TA', divisionCode: 'FIN' })).toEqual({
      role: 'architect',
      architectArea: 'TA',
      divisionCode: 'FIN',
    })
  })

  it('아키텍트가 아니면 영역을 받지 않는다', () => {
    expect(codeOf(() => normalizeGrant({ role: 'delivery', architectArea: 'AA', divisionCode: 'FIN' }))).toBe(
      'validation',
    )
  })

  it('관리자·감사자는 사업부문이 없고 나머지는 필수다', () => {
    expect(normalizeGrant({ role: 'admin' }).divisionCode).toBeNull()
    expect(codeOf(() => normalizeGrant({ role: 'auditor', divisionCode: 'FIN' }))).toBe('validation')
    for (const role of ['common_dev', 'delivery', 'sales'] as const) {
      expect(codeOf(() => normalizeGrant({ role }))).toBe('validation')
      expect(normalizeGrant({ role, divisionCode: 'AIR' }).divisionCode).toBe('AIR')
    }
  })

  it('같은 활성 부여가 있으면 거부한다', () => {
    const grant = normalizeGrant({ role: 'sales', divisionCode: 'LOG' })
    expect(codeOf(() => ensureNotDuplicate([grant], { ...grant }))).toBe('role-duplicate')
    expect(codeOf(() => ensureNotDuplicate([grant], { ...grant, divisionCode: 'MOB' }))).toBeNull()
  })

  it('마지막 관리자는 잃을 수 없다', () => {
    expect(codeOf(() => ensureAdminRemains(['a'], 'a'))).toBe('last-admin')
    expect(codeOf(() => ensureAdminRemains([], 'a'))).toBe('last-admin')
    expect(codeOf(() => ensureAdminRemains(['a', 'b'], 'a'))).toBeNull()
    expect(codeOf(() => ensureAdminRemains(['b'], 'a'))).toBeNull()
  })
})
