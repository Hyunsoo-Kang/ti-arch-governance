import { describe, expect, it } from 'vitest'
import { checkArtifactProject, projectAllowed, projectOutOfScope } from './artifact-project.js'

const active = { divisionCode: 'FIN', status: 'active' as const }

describe('산출물의 프로젝트 (007 data-model §2, 067)', () => {
  it('ADR·리뷰·원칙만 프로젝트를 가진다', () => {
    expect(['ADR', 'REV', 'PRN'].every((t) => projectAllowed(t as 'ADR'))).toBe(true)
    expect(['BSL', 'CMP'].some((t) => projectAllowed(t as 'BSL'))).toBe(false)
    expect(() => checkArtifactProject('BSL', ['FIN'], active)).toThrow(/ADR·리뷰·원칙/)
  })

  it('프로젝트 부문이 산출물 부문 중 하나여야 한다', () => {
    expect(() => checkArtifactProject('ADR', ['FIN', 'AIR'], active)).not.toThrow()
    expect(() => checkArtifactProject('REV', ['AIR'], active)).toThrow(/부문/)
  })

  it('원칙은 범위에 든 고객사의 프로젝트만 고른다', () => {
    const p = { ...active, clientId: 'c1' }
    expect(() => checkArtifactProject('PRN', ['FIN'], p, ['c1'])).not.toThrow()
    expect(() => checkArtifactProject('PRN', ['FIN'], p, ['c2'])).toThrow(/고객사/)
    expect(() => checkArtifactProject('PRN', ['FIN'], { ...active, clientId: null }, ['c1'])).toThrow(
      /고객사/,
    )
    expect(() => checkArtifactProject('PRN', ['FIN'], p, [])).toThrow(/고객사/)
  })

  it('종료된 프로젝트는 새로 고를 수 없고, 해제(null)는 언제나 된다', () => {
    expect(() => checkArtifactProject('ADR', ['FIN'], { ...active, status: 'closed' })).toThrow(/종료/)
    expect(() => checkArtifactProject('PRN', ['FIN'], null)).not.toThrow()
  })

  it('범위에서 프로젝트 고객사가 빠지면 연결을 풀 대상이다', () => {
    expect(projectOutOfScope('c1', ['c1', 'c2'])).toBe(false)
    expect(projectOutOfScope('c1', ['c2'])).toBe(true)
    expect(projectOutOfScope(null, ['c1'])).toBe(true)
  })
})
