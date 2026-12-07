import { describe, expect, it } from 'vitest'
import { componentFlags, isViolationLevel } from './flags.js'

const intel = (state: string | null, total = 0) => ({
  cycle: state ? { state } : null,
  vulnerabilities: { total },
})

describe('구성 요소 경고 표시', () => {
  it('금지·퇴출 예정만 기준선 위반이다', () => {
    expect(['prohibited', 'sunset', 'standard', 'allowed', 'assess'].map(isViolationLevel)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ])
  })

  it('위반이면 위반이자 경고', () => {
    expect(componentFlags({ baseline: { level: 'sunset' }, intel: null })).toEqual({
      violation: true,
      flagged: true,
    })
  })

  it('지원 종료·곧 종료·취약점은 위반은 아니어도 경고', () => {
    for (const signals of [intel('eol'), intel('soon'), intel('supported', 1)])
      expect(componentFlags({ baseline: { level: 'standard' }, intel: signals })).toEqual({
        violation: false,
        flagged: true,
      })
  })

  it('기준선이 허용하고 지원 중이며 취약점이 없으면 아무 표시도 없다', () => {
    expect(componentFlags({ baseline: { level: 'allowed' }, intel: intel('supported') })).toEqual({
      violation: false,
      flagged: false,
    })
    expect(componentFlags({ baseline: null, intel: intel('unknown') })).toEqual({
      violation: false,
      flagged: false,
    })
  })
})
