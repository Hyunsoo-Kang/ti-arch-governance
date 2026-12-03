import { describe, expect, it } from 'vitest'
import { hasFilters } from './list-filters'

describe('hasFilters', () => {
  const base = { q: '', status: 'all', page: 1 }

  it('쪽 번호만 다르면 조건이 없는 것으로 본다', () => {
    expect(hasFilters({ ...base, page: 3 }, base)).toBe(false)
  })

  it('검색어나 상태가 기본값과 다르면 조건이 있다', () => {
    expect(hasFilters({ ...base, q: 'kafka' }, base)).toBe(true)
    expect(hasFilters({ ...base, status: 'draft' }, base)).toBe(true)
  })
})
