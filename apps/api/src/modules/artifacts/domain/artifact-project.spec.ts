import { describe, expect, it } from 'vitest'
import { checkArtifactProject, projectAllowed } from './artifact-project.js'

const active = { divisionCode: 'FIN', status: 'active' as const }

describe('산출물의 프로젝트 (007 data-model §2)', () => {
  it('ADR·리뷰만 프로젝트를 가진다', () => {
    expect(['ADR', 'REV'].every((t) => projectAllowed(t as 'ADR'))).toBe(true)
    expect(['PRN', 'BSL', 'CMP'].some((t) => projectAllowed(t as 'PRN'))).toBe(false)
    expect(() => checkArtifactProject('PRN', ['FIN'], active)).toThrow(/ADR·리뷰/)
  })

  it('프로젝트 부문이 산출물 부문 중 하나여야 한다', () => {
    expect(() => checkArtifactProject('ADR', ['FIN', 'AIR'], active)).not.toThrow()
    expect(() => checkArtifactProject('REV', ['AIR'], active)).toThrow(/부문/)
  })

  it('종료된 프로젝트는 새로 고를 수 없고, 해제(null)는 언제나 된다', () => {
    expect(() => checkArtifactProject('ADR', ['FIN'], { ...active, status: 'closed' })).toThrow(/종료/)
    expect(() => checkArtifactProject('PRN', ['FIN'], null)).not.toThrow()
  })
})
