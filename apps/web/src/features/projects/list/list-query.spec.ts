import { describe, expect, it } from 'vitest'
import { projectFiltersFrom } from '../project-filters'
import { listQueryOf, rowRange } from './list-query'

describe('listQueryOf', () => {
  it('sends only non-default filters', () => {
    expect(listQueryOf(projectFiltersFrom({}), 12, [])).toEqual({ status: 'active', page: 1, limit: 12 })
  })

  it('keeps a known division and drops an unknown one', () => {
    const f = projectFiltersFrom({ division: 'FIN', status: 'all', phase: 'build', q: 'erp', page: '2' })
    expect(listQueryOf(f, 20, [{ code: 'FIN' }])).toEqual({
      division: 'FIN',
      phase: 'build',
      q: 'erp',
      page: 2,
      limit: 20,
    })
    expect(listQueryOf(f, 20, [{ code: 'AIR' }])).not.toHaveProperty('division')
  })
})

describe('rowRange', () => {
  it('reports the shown rows of a page', () => {
    expect(rowRange(0, 1, 12)).toEqual({ pageCount: 1, from: 0, to: 0 })
    expect(rowRange(30, 3, 12)).toEqual({ pageCount: 3, from: 25, to: 30 })
  })
})
