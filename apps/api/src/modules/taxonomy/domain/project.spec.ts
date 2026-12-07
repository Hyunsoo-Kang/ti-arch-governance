import { describe, expect, it } from 'vitest'
import {
  checkProjectCode,
  nextProjectCode,
  checkProjectDescription,
  checkProjectName,
  checkProjectPeriod,
  parseProjectDate,
  parseProjectKey,
  projectKey,
} from './project.js'

const field = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return (error as { details?: { errors?: { field: string }[] } }).details?.errors?.[0]?.field ?? 'thrown'
  }
}

describe('프로젝트 (data-model Project)', () => {
  it('Project.code: 대문자로 맞추고 형식을 검사한다', () => {
    expect(checkProjectCode(' fin-ngb ')).toBe('FIN-NGB')
    expect(checkProjectCode('A1')).toBe('A1')
    for (const bad of ['A', '-AB', 'AB_C', 'A'.repeat(21), '한글', ''])
      expect(
        field(() => checkProjectCode(bad)),
        bad,
      ).toBe('code')
  })

  it('Project.name·Project.description 길이', () => {
    expect(checkProjectName('  차세대   정산  ')).toBe('차세대 정산')
    expect(field(() => checkProjectName(' '))).toBe('name')
    expect(field(() => checkProjectName('가'.repeat(81)))).toBe('name')
    expect(checkProjectDescription('  ')).toBeNull()
    expect(field(() => checkProjectDescription('가'.repeat(501)))).toBe('description')
  })

  it('Project.ends_on은 starts_on 이후이고 날짜는 실제 달력이어야 한다', () => {
    const s = parseProjectDate('startsOn', '2027-01-01')
    expect(field(() => checkProjectPeriod(s, parseProjectDate('endsOn', '2026-12-31')))).toBe('endsOn')
    expect(field(() => checkProjectPeriod(s, parseProjectDate('endsOn', '2027-01-01')))).toBeNull()
    expect(field(() => parseProjectDate('endsOn', '2027-02-30'))).toBe('endsOn')
    expect(field(() => parseProjectDate('startsOn', '2027/01/01'))).toBe('startsOn')
    expect(parseProjectDate('startsOn', null)).toBeNull()
  })

  it('부문/코드 키', () => {
    expect(projectKey('FIN', 'NGB')).toBe('FIN/NGB')
    expect(parseProjectKey('FIN/NGB')).toEqual({ divisionCode: 'FIN', code: 'NGB' })
    expect(parseProjectKey('NGB')).toBeNull()
    expect(parseProjectKey('A/B/C')).toBeNull()
  })
})

describe('다음 프로젝트 코드', () => {
  it('처음이면 001', () => {
    expect(nextProjectCode('FIN', '2026', [])).toBe('FIN-2026-001')
  })
  it('같은 부문·연도의 가장 큰 번호 다음', () => {
    expect(nextProjectCode('FIN', '2026', ['FIN-2026-001', 'FIN-2026-007', 'FIN-2026-003'])).toBe(
      'FIN-2026-008',
    )
  })
  it('다른 연도·손으로 붙인 코드는 세지 않는다', () => {
    expect(nextProjectCode('FIN', '2026', ['FIN-2025-040', 'FIN-2026-X1', 'PAY-GW'])).toBe('FIN-2026-001')
  })
  it('999를 넘으면 자릿수가 늘어난다', () => {
    expect(nextProjectCode('AIR', '2026', ['AIR-2026-999'])).toBe('AIR-2026-1000')
  })
  it('가장 긴 부문 코드여도 20자 규칙 안이다', () => {
    expect(() => checkProjectCode(nextProjectCode('COMMON', '2026', []))).not.toThrow()
  })
})
