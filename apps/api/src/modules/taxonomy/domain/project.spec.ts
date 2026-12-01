import { describe, expect, it } from 'vitest'
import {
  checkProjectCode,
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
