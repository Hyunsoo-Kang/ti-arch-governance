import { describe, expect, it } from 'vitest'
import type { JudgeAnswer } from './judge.js'
import { decideScope, judgedAreas } from './scope-judge.js'

const answers = (division: [string, number], project: [string, number]): Record<string, JudgeAnswer> => ({
  division: { type: 'choice', choice: division[0], confidence: division[1], probabilities: {} },
  project: { type: 'choice', choice: project[0], confidence: project[1], probabilities: {} },
  area_AA: { type: 'noul', noul: 0.2 },
  area_TA: { type: 'noul', noul: 0.91 },
  area_DA: { type: 'noul', noul: 0.75 },
})

const proposal = { divisionCode: 'FIN', projectCode: 'NB', newProjectName: null }

describe('범위 신뢰도 (011 US2)', () => {
  it('제안과 같고 둘 다 0.9 이상이면 자동 확정', () => {
    const j = decideScope('jev', answers(['FIN', 0.97], ['NB', 0.92]), proposal)
    expect(j).toMatchObject({ agrees: true, autoConfirmed: true, confidence: 0.92 })
    expect(j && judgedAreas(j)).toEqual(['TA', 'DA'])
  })

  it('신뢰도가 낮거나 제안과 다르면 묻는다', () => {
    expect(decideScope('jev', answers(['FIN', 0.97], ['NB', 0.6]), proposal)?.autoConfirmed).toBe(false)
    const other = decideScope('jev', answers(['AIR', 0.99], ['NB', 0.99]), proposal)
    expect(other).toMatchObject({ agrees: false, autoConfirmed: false })
  })

  it('프로젝트 없음은 none과, 새 프로젝트 제안은 new와 맞춘다. 새 프로젝트는 늘 묻는다', () => {
    const none = { divisionCode: 'FIN', projectCode: null, newProjectName: null }
    expect(decideScope('jev', answers(['FIN', 0.95], ['none', 0.95]), none)?.autoConfirmed).toBe(true)
    const fresh = { divisionCode: 'FIN', projectCode: null, newProjectName: '신규' }
    expect(decideScope('jev', answers(['FIN', 0.95], ['new', 0.95]), fresh)).toMatchObject({
      agrees: true,
      autoConfirmed: false,
    })
  })

  it('답 꼴이 맞지 않으면 null', () => {
    expect(decideScope('jev', { division: { type: 'noul', noul: 1 } }, proposal)).toBeNull()
  })
})
