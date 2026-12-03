import { describe, expect, it } from 'vitest'
import { draftErrors, draftFields, draftFrom } from './project-draft'

const blank = draftFrom(undefined, [])

describe('project draft', () => {
  it('preselects the only manageable division', () => {
    expect(draftFrom(undefined, [{ code: 'FIN' }]).division).toBe('FIN')
    expect(blank.division).toBeUndefined()
  })

  it('reports each invalid field', () => {
    expect(draftErrors({ ...blank, startsOn: '2026-05-01', endsOn: '2026-04-30' })).toEqual({
      division: 'required',
      code: 'codeRule',
      name: 'required',
      endsOn: 'period',
    })
    expect(draftErrors({ ...blank, division: 'FIN', code: ' ngb-2 ', name: '차세대' })).toEqual({})
  })

  it('normalizes fields and drops empty gate dates', () => {
    const fields = draftFields({
      ...blank,
      code: ' ngb ',
      name: ' 차세대 정산 ',
      description: '  ',
      lead: { id: 'u1', name: '김' },
      plan: { g1: '2026-06-01', g2: '' },
    })
    expect(fields).toMatchObject({
      code: 'NGB',
      name: '차세대 정산',
      description: null,
      startsOn: null,
      leadArchitectId: 'u1',
      pmId: null,
      gatePlan: [{ gateId: 'g1', dueOn: '2026-06-01' }],
    })
  })
})
